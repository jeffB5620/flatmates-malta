-- Photos and a description of the flat, shared in chat.
--
-- Hosts, and roomies who already have a flat, add up to 8 photos of it. The photos are never on
-- anyone's profile: they show only inside a chat, once the flat's card has been sent there
-- ("Show my flat" / "Show our flat"). Roomies share one set: either of them can add or remove.
--
-- Roomies also get a short description and the number of bedrooms, like a host's listing.

-- Roomie flat details ------------------------------------------------------
alter table roomies
  add column flat_notes text check (flat_notes is null or char_length(flat_notes) <= 500),
  add column flat_bedrooms smallint check (flat_bedrooms is null or flat_bedrooms between 2 and 6);

-- set_roomie_plan gains notes and bedrooms. The old version is replaced (not overloaded) so phones
-- still on an older build keep working: the new arguments have defaults.
drop function set_roomie_plan(roomie_plan, text, int, boolean, date);
create function set_roomie_plan(
  new_plan roomie_plan,
  area text default null,
  rent int default null,
  bills_included boolean default false,
  available_from date default null,
  notes text default null,
  bedrooms int default null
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
    flat_available_from = case when new_plan = 'have_flat' then available_from end,
    -- An older phone sends no notes or bedrooms: keep what's there.
    flat_notes = case when new_plan = 'have_flat' then coalesce(nullif(trim(notes), ''), flat_notes) end,
    flat_bedrooms = case when new_plan = 'have_flat' then coalesce(bedrooms, flat_bedrooms) end
  where status = 'accepted' and (requester_id = auth.uid() or partner_id = auth.uid());
  if not found then
    raise exception 'You don''t have a roomie yet.' using errcode = '42501';
  end if;
end;
$$;
revoke all on function set_roomie_plan(roomie_plan, text, int, boolean, date, text, int) from public, anon;
grant execute on function set_roomie_plan(roomie_plan, text, int, boolean, date, text, int) to authenticated;

-- Flat photos --------------------------------------------------------------
-- Each photo belongs to the person who added it. A roomie pair's flat photos are both people's.
create table flat_photos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  storage_path text not null unique,             -- object in the private 'flat-photos' bucket
  blurhash text not null,
  created_at timestamptz not null default now()
);
create index flat_photos_profile on flat_photos (profile_id);

alter table flat_photos enable row level security;

-- You and your roomie see the list (to manage it). Others only ever get photos through a chat card.
create policy flat_photos_read on flat_photos for select to authenticated
  using (profile_id = auth.uid() or profile_id = roomie_of(auth.uid()));
create policy flat_photos_add on flat_photos for insert to authenticated
  with check (profile_id = auth.uid()
              and (select count(*) from flat_photos f
                   where f.profile_id in (auth.uid(), coalesce(roomie_of(auth.uid()), auth.uid()))) < 8);
-- Either roomie can remove any of the pair's photos.
create policy flat_photos_remove on flat_photos for delete to authenticated
  using (profile_id = auth.uid() or profile_id = roomie_of(auth.uid()));

revoke all on flat_photos from anon, authenticated;
grant select, delete on flat_photos to authenticated;
grant insert (profile_id, storage_path, blurhash) on flat_photos to authenticated;

-- The files: private bucket, one folder per person ('<id>/<random>.jpg').
insert into storage.buckets (id, name, public) values ('flat-photos', 'flat-photos', false)
  on conflict (id) do nothing;

-- Who can open a flat photo: the person who added it, their roomie, and anyone in a chat where
-- one of them sent a flat card with that photo (and the card wasn't hidden).
create function can_see_flat_photo(viewer uuid, path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from flat_photos f
    where f.storage_path = path
      and (
        f.profile_id = viewer
        or f.profile_id = roomie_of(viewer)
        or exists (
          select 1 from messages m
          where m.kind = 'place' and not m.hidden
            and (m.sender_id = f.profile_id or m.sender_id = roomie_of(f.profile_id))
            and m.payload -> 'photos' @> jsonb_build_array(jsonb_build_object('path', path))
            and is_in_chat(m.chat_id, viewer)
            and not chat_has_block(m.chat_id, viewer)
        )
      )
  );
$$;
revoke all on function can_see_flat_photo(uuid, text) from public, anon;
grant execute on function can_see_flat_photo(uuid, text) to authenticated;

create policy flat_photos_files_read on storage.objects for select to authenticated
  using (bucket_id = 'flat-photos' and can_see_flat_photo(auth.uid(), name));
create policy flat_photos_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'flat-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy flat_photos_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'flat-photos'
         and ((storage.foldername(name))[1] = auth.uid()::text
              or (storage.foldername(name))[1] = roomie_of(auth.uid())::text));
