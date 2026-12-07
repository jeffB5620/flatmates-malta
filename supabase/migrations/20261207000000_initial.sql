-- Initial schema for the flatmate-matching app (spec v1, 7 Dec 2026).
-- For a Supabase project owned directly (EU region), not Lovable Cloud.
-- Run once in the Supabase SQL Editor (or with `supabase db push`).
--
-- Security model: row level security decides which ROWS someone can see or change;
-- column grants (at the end) decide which COLUMNS they can write. Columns set only by
-- the server (verified_at, approved, hidden, confirmed referee answers, passes) can't be
-- written from the app at all.


-- Enums ------------------------------------------------------------------
create type user_role as enum ('seeker', 'host');
create type gender as enum ('woman', 'man', 'nonbinary');
create type gender_pref as enum ('women', 'men', 'mixed');
create type stay_length as enum ('under6', '6to12', 'over12');
create type interest_status as enum ('interested', 'skipped');
create type referee_relation as enum ('landlord', 'flatmate', 'agent');
create type reference_status as enum ('requested', 'confirmed', 'uploaded', 'hidden');
create type report_status as enum ('open', 'actioned', 'dismissed');
create type pass_kind as enum ('seeker_pass', 'host_pass', 'boost');
create type referral_status as enum ('sent', 'contacted', 'viewing', 'lease_signed', 'fee_paid', 'closed');

-- Profiles ---------------------------------------------------------------
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role user_role not null default 'seeker',
  first_name text not null check (char_length(first_name) between 1 and 40),
  birth_date date not null check (birth_date <= (current_date - interval '18 years')),
  gender gender not null,
  occupation text not null default '' check (char_length(occupation) <= 80),
  nationality text not null default '',
  languages text[] not null default '{}',
  bio text not null default '' check (char_length(bio) <= 300),
  interests text[] not null default '{}',
  -- Hard requirements
  budget_min int,
  budget_max int,
  areas text[] not null default '{}',          -- empty = anywhere
  move_in_earliest date,
  move_in_latest date,
  stay stay_length not null default '6to12',
  gender_pref gender_pref not null default 'mixed',
  smoker boolean not null default false,
  ok_with_smokers boolean not null default false,
  has_pet boolean not null default false,
  ok_with_pets boolean not null default true,
  -- Lifestyle answers: { "<questionId>": { "value": 1-5, "importance": "low|medium|high" } }
  answers jsonb not null default '{}',
  -- Trust
  verified_at timestamptz,                      -- set only by the verification webhook
  video_intro_path text,                        -- storage path, set after moderation passes
  -- Lifecycle
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint budget_range check (budget_min is null or budget_max is null or budget_min <= budget_max),
  constraint move_in_range check (move_in_earliest is null or move_in_latest is null or move_in_earliest <= move_in_latest)
);

create table profile_photos (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  storage_path text not null,                    -- object in the private 'profile-photos' bucket
  blurhash text not null,                        -- blurred preview, the only part shown before a match
  position smallint not null check (position between 0 and 5),
  approved boolean not null default false,      -- set by the moderation check
  created_at timestamptz not null default now(),
  unique (profile_id, position)
);

-- One active host listing per person (spec: Host rules).
create table host_details (
  profile_id uuid primary key references profiles (id) on delete cascade,
  headline text not null check (char_length(headline) <= 120),
  area text not null,
  rooms_free smallint not null check (rooms_free between 1 and 3),
  rent_per_room int not null check (rent_per_room > 0),
  bills_included boolean not null default false,
  available_from date not null,
  min_stay_months smallint not null default 6,
  current_flatmates smallint not null default 0,
  lives_in_flat_declared_at timestamptz not null,
  landlord_permission_declared_at timestamptz not null,
  share_slug text unique,                       -- public share link
  created_at timestamptz not null default now()
);

-- Interest ("Interested" / "Skip") and connections -------------------------
create table interests (
  from_id uuid not null references profiles (id) on delete cascade,
  to_id uuid not null references profiles (id) on delete cascade,
  status interest_status not null,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);

-- A connection exists when both sides marked each other "interested".
create view connections with (security_invoker = true) as
select a.from_id as user_id, a.to_id as other_id, greatest(a.created_at, b.created_at) as connected_at
from interests a
join interests b on b.from_id = a.to_id and b.to_id = a.from_id
where a.status = 'interested' and b.status = 'interested';

create table blocks (
  blocker_id uuid not null references profiles (id) on delete cascade,
  blocked_id uuid not null references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

-- Chats: one-to-one and groups of 2–4 ----------------------------------------
create table chats (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  name text,
  complete boolean not null default false,      -- group marked itself complete
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table chat_members (
  chat_id uuid not null references chats (id) on delete cascade,
  profile_id uuid not null references profiles (id) on delete cascade,
  accepted_at timestamptz,                      -- null = invited, not yet accepted
  left_at timestamptz,
  primary key (chat_id, profile_id)
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references chats (id) on delete cascade,
  sender_id uuid references profiles (id) on delete set null,
  kind text not null default 'text' check (kind in ('text', 'photo', 'voice', 'place', 'meetup')),
  body text check (char_length(body) <= 2000),
  -- place card: { photos[], area, rent, bedrooms, url, notes }; meetup: { at, place }
  payload jsonb,
  hidden boolean not null default false,        -- hidden by moderation or scam check
  created_at timestamptz not null default now()
);
create index messages_chat_created on messages (chat_id, created_at);

-- References -------------------------------------------------------------
create table profile_references (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  referee_name text not null,
  referee_email text,                           -- never exposed to other users
  relation referee_relation not null,
  status reference_status not null default 'requested',
  place text,
  period text,
  paid_on_time text check (paid_on_time in ('yes', 'no', 'mostly')),
  good_condition boolean,
  would_again boolean,
  comment text check (char_length(comment) <= 300),
  letter_path text,                             -- uploaded letter photo, "not confirmed"
  form_token uuid not null default gen_random_uuid(),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (profile_id, referee_email)
);

-- Safety -----------------------------------------------------------------
create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references profiles (id) on delete set null,
  reported_id uuid references profiles (id) on delete set null,
  message_id uuid references messages (id) on delete set null,
  reason text not null,
  details text,
  status report_status not null default 'open',
  created_at timestamptz not null default now()
);

-- Purchases (written by the RevenueCat webhook only) -------------------------
create table passes (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  kind pass_kind not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  store_transaction_id text unique not null,
  created_at timestamptz not null default now()
);

create function has_active_pass(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from passes
    where profile_id = uid and kind in ('seeker_pass', 'host_pass') and now() between starts_at and ends_at
  );
$$;

-- Agent referrals ----------------------------------------------------------
create table agent_referrals (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid references profiles (id) on delete set null,
  chat_id uuid references chats (id) on delete set null,
  details jsonb not null,                       -- budget, areas, move-in, people
  consented_at timestamptz not null,
  agency text,
  status referral_status not null default 'sent',
  created_at timestamptz not null default now()
);

-- Row level security ---------------------------------------------------------
alter table profiles enable row level security;
alter table profile_photos enable row level security;
alter table host_details enable row level security;
alter table interests enable row level security;
alter table blocks enable row level security;
alter table chats enable row level security;
alter table chat_members enable row level security;
alter table messages enable row level security;
alter table profile_references enable row level security;
alter table reports enable row level security;
alter table passes enable row level security;
alter table agent_referrals enable row level security;

create function is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  );
$$;

create function is_chat_member(c uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from chat_members
    where chat_id = c and profile_id = uid and accepted_at is not null and left_at is null
  );
$$;

-- Profiles: anyone signed in sees profiles not blocked; each person edits only their own.
create policy profiles_read on profiles for select to authenticated
  using (not is_blocked_between(auth.uid(), id));
create policy profiles_insert on profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_update on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Rows (with the blurhash) are readable by everyone, so cards can show the blurred preview.
-- The photo files are a different matter: see the storage policy below.
create policy photos_read on profile_photos for select to authenticated
  using (approved or profile_id = auth.uid());
create policy photos_write on profile_photos for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Host details are shown only once the host is verified (spec: Host rules).
-- Hosts pay before their room goes live, so it is also hidden without an active Host pass.
create policy host_read on host_details for select to authenticated
  using (
    profile_id = auth.uid()
    or (
      exists (select 1 from profiles p where p.id = profile_id and p.verified_at is not null)
      and exists (select 1 from passes x where x.profile_id = host_details.profile_id and x.kind = 'host_pass'
                  and now() between x.starts_at and x.ends_at)
    )
  );
create policy host_write on host_details for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy interests_own on interests for all to authenticated
  using (from_id = auth.uid()) with check (from_id = auth.uid());
create policy interests_received on interests for select to authenticated
  using (to_id = auth.uid());

create policy blocks_own on blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- Members and people invited (not yet accepted) can see the chat.
-- Chats and memberships are created by a server function once two people are connected (built with chat).
create policy chats_read on chats for select to authenticated
  using (exists (select 1 from chat_members m where m.chat_id = chats.id and m.profile_id = auth.uid()));
create policy chat_members_read on chat_members for select to authenticated
  using (is_chat_member(chat_id, auth.uid()) or profile_id = auth.uid());
-- Accept an invite or leave a chat (only accepted_at and left_at can be written, see grants).
create policy chat_members_accept on chat_members for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Messaging needs an active pass (spec: Monetisation).
create policy messages_read on messages for select to authenticated
  using (is_chat_member(chat_id, auth.uid()) and (not hidden or sender_id = auth.uid()));
create policy messages_send on messages for insert to authenticated
  with check (sender_id = auth.uid() and is_chat_member(chat_id, auth.uid()) and has_active_pass(auth.uid()));

-- References: the owner manages their own rows. Other users read only the
-- public_references view, which leaves out the referee's email and form token.
-- The view runs with its owner's rights (no security_invoker), so it is not
-- limited by the owner-only policy on the base table.
-- Only the referee's own answers (through the emailed form, handled on the server) can
-- make a reference "confirmed"; the owner can't set that status themselves.
create policy references_owner_read on profile_references for select to authenticated
  using (profile_id = auth.uid());
create policy references_owner_insert on profile_references for insert to authenticated
  with check (profile_id = auth.uid() and status in ('requested', 'uploaded'));
create policy references_owner_update on profile_references for update to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and status in ('requested', 'uploaded', 'hidden'));
create policy references_owner_delete on profile_references for delete to authenticated
  using (profile_id = auth.uid());
create view public_references with (security_invoker = false) as
  select r.id, r.profile_id, r.referee_name, r.relation, r.status, r.place, r.period, r.paid_on_time,
         r.good_condition, r.would_again, r.comment, r.letter_path, r.confirmed_at
  from profile_references r
  where r.status in ('confirmed', 'uploaded')
    and not is_blocked_between(auth.uid(), r.profile_id);

create policy reports_create on reports for insert to authenticated
  with check (reporter_id = auth.uid());

create policy passes_read_own on passes for select to authenticated
  using (profile_id = auth.uid());

create policy referrals_create on agent_referrals for insert to authenticated
  with check (requested_by = auth.uid());
create policy referrals_read_own on agent_referrals for select to authenticated
  using (requested_by = auth.uid());

-- Photos stay private until a paid match -----------------------------------
-- The 'profile-photos' bucket is private (public = false). Files are stored as
-- '<profile id>/<file>'. A file can be downloaded (or given a signed URL) only by
-- its owner, or by someone connected to the owner who has an active pass.
-- Everyone else only ever gets the blurhash, so the blur cannot be removed on the phone.
insert into storage.buckets (id, name, public) values ('profile-photos', 'profile-photos', false)
on conflict (id) do nothing;

-- Takes the folder name as text: a file outside a '<uuid>/' folder must not make the check error.
create function can_see_photos_of(viewer uuid, owner_folder text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when viewer is null or owner_folder is null then false
    when owner_folder = viewer::text then true
    when owner_folder !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then false
    else has_active_pass(viewer)
         and exists (select 1 from connections c where c.user_id = viewer and c.other_id = owner_folder::uuid)
         and not is_blocked_between(viewer, owner_folder::uuid)
  end;
$$;

create policy profile_photos_files_read on storage.objects for select to authenticated
  using (bucket_id = 'profile-photos'
         and can_see_photos_of(auth.uid(), (storage.foldername(name))[1]));
create policy profile_photos_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy profile_photos_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Who can write which columns -------------------------------------------------
-- Start from nothing, then allow only what the app needs. Anyone not signed in gets nothing.
revoke all on all tables in schema public from anon, authenticated;

grant select on profiles, profile_photos, host_details, interests, connections, blocks, chats, chat_members,
  messages, profile_references, public_references, passes, agent_referrals to authenticated;

-- Profiles: not verified_at, video_intro_path, created_at (server only).
grant insert (id, role, first_name, birth_date, gender, occupation, nationality, languages, bio, interests,
  budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref, smoker, ok_with_smokers,
  has_pet, ok_with_pets, answers) on profiles to authenticated;
grant update (role, first_name, birth_date, gender, occupation, nationality, languages, bio, interests,
  budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref, smoker, ok_with_smokers,
  has_pet, ok_with_pets, answers, last_active_at) on profiles to authenticated;

-- Photos: not "approved" (set by moderation).
grant insert (profile_id, storage_path, blurhash, position) on profile_photos to authenticated;
grant update (position) on profile_photos to authenticated;
grant delete on profile_photos to authenticated;

-- Host listing: not share_slug (made on the server).
grant insert (profile_id, headline, area, rooms_free, rent_per_room, bills_included, available_from,
  min_stay_months, current_flatmates, lives_in_flat_declared_at, landlord_permission_declared_at)
  on host_details to authenticated;
grant update (headline, area, rooms_free, rent_per_room, bills_included, available_from, min_stay_months,
  current_flatmates, lives_in_flat_declared_at, landlord_permission_declared_at) on host_details to authenticated;
grant delete on host_details to authenticated;

grant insert (from_id, to_id, status) on interests to authenticated;
grant update (status) on interests to authenticated;
grant delete on interests to authenticated;

grant insert (blocker_id, blocked_id) on blocks to authenticated;
grant delete on blocks to authenticated;

-- Only accept an invite or leave: never move yourself into another chat.
grant update (accepted_at, left_at) on chat_members to authenticated;

-- Messages: not "hidden" (set by moderation and the scam check).
grant insert (chat_id, sender_id, kind, body, payload) on messages to authenticated;

-- References: not the referee's answers, confirmed_at or form_token.
grant insert (profile_id, referee_name, referee_email, relation, status, place, period, letter_path)
  on profile_references to authenticated;
grant update (referee_name, referee_email, relation, status, place, period, letter_path)
  on profile_references to authenticated;
grant delete on profile_references to authenticated;

grant insert (reporter_id, reported_id, message_id, reason, details) on reports to authenticated;
grant insert (requested_by, chat_id, details, consented_at) on agent_referrals to authenticated;

-- Helper functions: callable by signed-in people (the policies above use them), not by anyone else.
revoke execute on function has_active_pass(uuid), is_blocked_between(uuid, uuid), is_chat_member(uuid, uuid),
  can_see_photos_of(uuid, text) from public, anon;
grant execute on function has_active_pass(uuid), is_blocked_between(uuid, uuid), is_chat_member(uuid, uuid),
  can_see_photos_of(uuid, text) to authenticated, service_role;
