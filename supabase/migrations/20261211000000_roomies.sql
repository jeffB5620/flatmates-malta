-- Roomies: two seekers link their profiles (like partners on Feeld) and look for a third person together,
-- either to find a flat with ('find_flat') or to fill a room in the flat they already have ('have_flat').
-- Free for both. Each person can have one roomie at a time.
--
-- People can't write this table directly: every change goes through the functions below,
-- which check the rules (both seekers, matched, not blocked, neither already linked).

create type roomie_status as enum ('pending', 'accepted');
create type roomie_plan as enum ('find_flat', 'have_flat');

create table roomies (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references profiles (id) on delete cascade,
  partner_id uuid not null references profiles (id) on delete cascade,
  status roomie_status not null default 'pending',
  plan roomie_plan not null default 'find_flat',
  -- The flat they already have (plan 'have_flat'). Rent is for the free room.
  flat_area text,
  flat_rent int check (flat_rent is null or flat_rent > 0),
  flat_bills_included boolean not null default false,
  flat_available_from date,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester_id <> partner_id),
  constraint have_flat_details check (
    plan = 'find_flat' or (flat_area is not null and flat_rent is not null and flat_available_from is not null)
  )
);
-- One link (pending or accepted) per pair of people, whichever way round.
create unique index roomies_pair on roomies (least(requester_id, partner_id), greatest(requester_id, partner_id));
create index roomies_partner on roomies (partner_id);

alter table roomies enable row level security;

-- Accepted links are public to everyone signed in (the "Roomie: Name" tag), unless blocked.
-- Requests are seen only by the two people involved.
create policy roomies_read on roomies for select to authenticated
  using (
    requester_id = auth.uid() or partner_id = auth.uid()
    or (status = 'accepted'
        and not is_blocked_between(auth.uid(), requester_id)
        and not is_blocked_between(auth.uid(), partner_id))
  );

-- Supabase grants new tables to everyone by default: take that back, then allow reading only.
revoke all on roomies from anon, authenticated;
grant select on roomies to authenticated;

-- The accepted roomie of `uid`, if any.
create function roomie_of(uid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case when r.requester_id = uid then r.partner_id else r.requester_id end
  from roomies r
  where r.status = 'accepted' and (r.requester_id = uid or r.partner_id = uid)
  limit 1;
$$;
revoke all on function roomie_of(uuid) from public, anon;
grant execute on function roomie_of(uuid) to authenticated;

-- Ask `other` to be your roomie. Both must be seekers who matched, with no roomie yet.
create function request_roomie(other uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if me is null or other is null or other = me then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- Serialise requests touching either person, so two at once can't both succeed.
  perform pg_advisory_xact_lock(hashtext(least(me, other)::text || greatest(me, other)::text));
  if (select count(*) from profiles p where p.id in (me, other) and p.role = 'seeker') <> 2 then
    raise exception 'Only two people looking for a room can be roomies.' using errcode = '42501';
  end if;
  if not exists (select 1 from connections c where c.user_id = me and c.other_id = other) then
    raise exception 'You can only add someone you matched with as your roomie.' using errcode = '42501';
  end if;
  if is_blocked_between(me, other) then
    raise exception 'This isn''t available.' using errcode = '42501';
  end if;
  if roomie_of(me) is not null then
    raise exception 'You already have a roomie. Unlink first to choose someone else.' using errcode = '42501';
  end if;
  if roomie_of(other) is not null then
    raise exception 'They already have a roomie.' using errcode = '42501';
  end if;
  if exists (select 1 from roomies r where least(r.requester_id, r.partner_id) = least(me, other)
             and greatest(r.requester_id, r.partner_id) = greatest(me, other)) then
    raise exception 'There''s already a roomie request between you.' using errcode = '42501';
  end if;
  insert into roomies (requester_id, partner_id) values (me, other) returning id into new_id;
  return new_id;
end;
$$;
revoke all on function request_roomie(uuid) from public, anon;
grant execute on function request_roomie(uuid) to authenticated;

-- Accept or decline a request sent to you. Accepting cancels any other requests either of you had.
create function respond_roomie(link uuid, accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r roomies;
begin
  select * into r from roomies where id = link and partner_id = me and status = 'pending' for update;
  if not found then
    raise exception 'This request isn''t available any more.' using errcode = '42501';
  end if;
  if not accept then
    delete from roomies where id = link;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext(least(r.requester_id, me)::text || greatest(r.requester_id, me)::text));
  if roomie_of(me) is not null or roomie_of(r.requester_id) is not null then
    raise exception 'One of you already has a roomie.' using errcode = '42501';
  end if;
  if is_blocked_between(me, r.requester_id) then
    raise exception 'This isn''t available.' using errcode = '42501';
  end if;
  update roomies set status = 'accepted', accepted_at = now() where id = link;
  delete from roomies
  where status = 'pending' and id <> link
    and (requester_id in (me, r.requester_id) or partner_id in (me, r.requester_id));
end;
$$;
revoke all on function respond_roomie(uuid, boolean) from public, anon;
grant execute on function respond_roomie(uuid, boolean) to authenticated;

-- Unlink from your roomie, withdraw a request you sent, or decline one sent to you.
create function remove_roomie(link uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from roomies where id = link and (requester_id = auth.uid() or partner_id = auth.uid());
end;
$$;
revoke all on function remove_roomie(uuid) from public, anon;
grant execute on function remove_roomie(uuid) to authenticated;

-- Either roomie sets what the pair is looking for, and the flat when they have one.
create function set_roomie_plan(
  new_plan roomie_plan,
  area text default null,
  rent int default null,
  bills_included boolean default false,
  available_from date default null
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if new_plan = 'have_flat' and (area is null or rent is null or rent <= 0 or available_from is null) then
    raise exception 'Add the area, the rent for the free room and when it''s free.' using errcode = '22023';
  end if;
  update roomies set
    plan = new_plan,
    flat_area = case when new_plan = 'have_flat' then area end,
    flat_rent = case when new_plan = 'have_flat' then rent end,
    flat_bills_included = case when new_plan = 'have_flat' then coalesce(bills_included, false) else false end,
    flat_available_from = case when new_plan = 'have_flat' then available_from end
  where status = 'accepted' and (requester_id = auth.uid() or partner_id = auth.uid());
  if not found then
    raise exception 'You don''t have a roomie yet.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function set_roomie_plan(roomie_plan, text, int, boolean, date) from public, anon;
grant execute on function set_roomie_plan(roomie_plan, text, int, boolean, date) to authenticated;

-- Blocking your roomie ends the link.
create function end_roomie_on_block() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from roomies
  where (requester_id = new.blocker_id and partner_id = new.blocked_id)
     or (requester_id = new.blocked_id and partner_id = new.blocker_id);
  return new;
end;
$$;
create trigger blocks_end_roomie after insert on blocks
  for each row execute function end_roomie_on_block();

-- Becoming a host ends the link (roomies are two people looking for a third).
create function end_roomie_on_host() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role = 'host' and old.role <> 'host' then
    delete from roomies where requester_id = new.id or partner_id = new.id;
  end if;
  return new;
end;
$$;
create trigger profiles_end_roomie after update of role on profiles
  for each row execute function end_roomie_on_host();
