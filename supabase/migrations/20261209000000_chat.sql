-- Chat: opening a chat between two matched people, live updates, and safety rules.

-- Opens (or finds) the one-to-one chat with `other`. Allowed only when you are matched
-- (both said Interested), you have an active pass, and neither of you has blocked the other.
-- Runs with the owner's rights because people can't create chats or memberships themselves.
create function open_chat(other uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  found uuid;
begin
  if me is null or other is null or other = me then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from connections c where c.user_id = me and c.other_id = other) then
    raise exception 'You can only chat with people you matched with.' using errcode = '42501';
  end if;
  if is_blocked_between(me, other) then
    raise exception 'This chat isn''t available.' using errcode = '42501';
  end if;
  if not has_active_pass(me) then
    raise exception 'Chat needs an active pass.' using errcode = '42501';
  end if;

  select c.id into found
  from chats c
  join chat_members a on a.chat_id = c.id and a.profile_id = me
  join chat_members b on b.chat_id = c.id and b.profile_id = other
  where not c.is_group
  limit 1;
  if found is not null then
    return found;
  end if;

  insert into chats (is_group, created_by) values (false, me) returning id into found;
  insert into chat_members (chat_id, profile_id, accepted_at) values (found, me, now()), (found, other, now());
  return found;
end;
$$;

revoke all on function open_chat(uuid) from public, anon;
grant execute on function open_chat(uuid) to authenticated;

-- True when someone in the chat has blocked `uid` or been blocked by them.
create function chat_has_block(c uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from chat_members m
    where m.chat_id = c and m.profile_id <> uid and is_blocked_between(uid, m.profile_id)
  );
$$;

revoke all on function chat_has_block(uuid, uuid) from public, anon;
grant execute on function chat_has_block(uuid, uuid) to authenticated;

-- Sending also stops once either person blocks the other.
drop policy messages_send on messages;
create policy messages_send on messages for insert to authenticated
  with check (sender_id = auth.uid() and is_chat_member(chat_id, auth.uid()) and has_active_pass(auth.uid())
              and not chat_has_block(chat_id, auth.uid()));

-- The deposit rule (spec: Host rules), checked here so it can't be skipped on the phone:
-- a host asking for money before a viewing gets the message hidden. The sender still sees it.
create function hide_money_requests() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.body ~* '\m(deposit|advance|upfront|up front|holding fee|reserve the room|transfer|revolut|western union|bank details|iban)\M'
     and exists (select 1 from profiles p where p.id = new.sender_id and p.role = 'host') then
    new.hidden := true;
  end if;
  return new;
end;
$$;

create trigger messages_hide_money before insert on messages
  for each row execute function hide_money_requests();

-- Live updates: the app listens for new messages. Row level security still decides who gets each one.
alter publication supabase_realtime add table messages;
