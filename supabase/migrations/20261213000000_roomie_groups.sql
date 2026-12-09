-- Group chats for roomies: two linked roomies and a third person, to find a flat together or fill
-- the room in the flat they have.
--
-- Either roomie starts the group with someone they matched with. The roomie joins straight away;
-- the third person is invited and sees nothing until they accept. Sending still needs a pass, and
-- the deposit rule and blocking work as in one-to-one chats.
--
-- People can't create chats or change memberships themselves: everything goes through the functions below.

-- In a chat, invited or joined, and not left.
create function is_in_chat(c uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from chat_members where chat_id = c and profile_id = uid and left_at is null);
$$;
revoke all on function is_in_chat(uuid, uuid) from public, anon;
grant execute on function is_in_chat(uuid, uuid) to authenticated;

-- Someone invited to a group can see who's in it before saying yes.
drop policy chat_members_read on chat_members;
create policy chat_members_read on chat_members for select to authenticated
  using (is_in_chat(chat_id, auth.uid()) or profile_id = auth.uid());

-- Accepting and leaving go through respond_group_invite and leave_group, so nobody can rejoin a chat they left.
drop policy chat_members_accept on chat_members;
revoke update on chat_members from authenticated;

-- People who left a chat no longer stop the others from talking.
create or replace function chat_has_block(c uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from chat_members m
    where m.chat_id = c and m.profile_id <> uid and m.left_at is null and is_blocked_between(uid, m.profile_id)
  );
$$;

-- Start a group chat with your roomie and `third`, someone you matched with. Returns the chat.
-- If the three of you already have one, you get that one back.
create function start_roomie_group(third uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  mate uuid;
  found uuid;
  my_left timestamptz;
  third_left timestamptz;
begin
  if me is null or third is null or third = me then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  mate := roomie_of(me);
  if mate is null then
    raise exception 'Link up with a roomie first.' using errcode = '42501';
  end if;
  if third = mate then
    raise exception 'They''re already your roomie.' using errcode = '42501';
  end if;
  if not exists (select 1 from connections c where c.user_id = me and c.other_id = third) then
    raise exception 'You can only add someone you matched with.' using errcode = '42501';
  end if;
  if is_blocked_between(me, third) or is_blocked_between(mate, third) then
    raise exception 'This isn''t available.' using errcode = '42501';
  end if;
  if not has_active_pass(me) then
    raise exception 'Chat needs an active pass.' using errcode = '42501';
  end if;

  -- One group per three people: two taps at once can't make two.
  perform pg_advisory_xact_lock(hashtext(least(me, mate)::text || greatest(me, mate)::text || third::text));

  select c.id, a.left_at, t.left_at into found, my_left, third_left
  from chats c
  join chat_members a on a.chat_id = c.id and a.profile_id = me
  join chat_members b on b.chat_id = c.id and b.profile_id = mate
  join chat_members t on t.chat_id = c.id and t.profile_id = third
  where c.is_group
  order by c.created_at desc
  limit 1;
  if found is not null then
    if third_left is not null then
      raise exception 'They said no to a group chat with you two, or left it.' using errcode = '42501';
    end if;
    if my_left is not null then
      raise exception 'You left this group chat.' using errcode = '42501';
    end if;
    return found;
  end if;

  insert into chats (is_group, created_by) values (true, me) returning id into found;
  insert into chat_members (chat_id, profile_id, accepted_at) values
    (found, me, now()), (found, mate, now()), (found, third, null);
  return found;
end;
$$;
revoke all on function start_roomie_group(uuid) from public, anon;
grant execute on function start_roomie_group(uuid) to authenticated;

-- Say yes or no to a group chat you were invited to.
create function respond_group_invite(chat uuid, accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update chat_members
  set accepted_at = case when accept then now() end,
      left_at = case when accept then null else now() end
  where chat_id = chat and profile_id = auth.uid() and accepted_at is null and left_at is null;
  if not found then
    raise exception 'This invite isn''t available any more.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function respond_group_invite(uuid, boolean) from public, anon;
grant execute on function respond_group_invite(uuid, boolean) to authenticated;

-- Leave a group chat. You stop seeing it and can't come back.
create function leave_group(chat uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update chat_members m set left_at = now()
  from chats c
  where c.id = m.chat_id and c.is_group and m.chat_id = chat and m.profile_id = auth.uid() and m.left_at is null;
end;
$$;
revoke all on function leave_group(uuid) from public, anon;
grant execute on function leave_group(uuid) to authenticated;

-- Blocking someone takes you out of any group chat you share with them.
create function leave_groups_on_block() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update chat_members m set left_at = now()
  from chats c
  where c.id = m.chat_id and c.is_group and m.profile_id = new.blocker_id and m.left_at is null
    and exists (select 1 from chat_members o where o.chat_id = m.chat_id and o.profile_id = new.blocked_id);
  return new;
end;
$$;
create trigger blocks_leave_groups after insert on blocks
  for each row execute function leave_groups_on_block();

-- Live updates: the app hears about invites and people joining or leaving.
-- Row level security still decides who gets each change.
alter publication supabase_realtime add table chat_members;
