-- Fix: rooms of verified hosts with a Host pass were hidden from everyone else.
-- The host_read policy looked up the host's pass in `passes`, but people can only read their
-- own passes, so the lookup always came back empty. This function checks with the owner's rights.

create function host_room_is_live(host uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = host and p.verified_at is not null)
     and exists (select 1 from passes x where x.profile_id = host and x.kind = 'host_pass'
                 and now() between x.starts_at and x.ends_at);
$$;

revoke all on function host_room_is_live(uuid) from public;
grant execute on function host_room_is_live(uuid) to authenticated;

drop policy host_read on host_details;
create policy host_read on host_details for select to authenticated
  using (profile_id = auth.uid() or host_room_is_live(profile_id));
