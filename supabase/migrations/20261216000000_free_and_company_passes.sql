-- Two ways to get a pass without paying in the store:
--
-- 1. Founding members: the first 30 people looking for a room and the first 30 hosts get their first
--    3-month pass free. One each, never a second.
-- 2. Company codes: a company pays Jeff directly and gets a code (for example ACME2027) with a number
--    of places. Each employee types the code in the app once and gets a 3-month pass.
--
-- Both give the pass that fits the person: a Host pass for hosts, a seeker pass for everyone else.
-- Passes made here have a store_transaction_id starting 'founding:' or 'company:', so they can be
-- told apart from store purchases and counted.

-- Starts a new pass of `p_kind` for `p_profile`: now, or straight after a running pass of that kind.
create function grant_free_pass(p_profile uuid, p_kind pass_kind, p_transaction text, p_months int)
returns passes
language plpgsql security definer set search_path = public as $$
declare
  starts timestamptz;
  created passes;
begin
  perform pg_advisory_xact_lock(hashtext('pass:' || p_profile::text));
  select greatest(now(), coalesce(max(ends_at), now())) into starts
  from passes where profile_id = p_profile and kind = p_kind and ends_at > now();
  insert into passes (profile_id, kind, starts_at, ends_at, store_transaction_id)
  values (p_profile, p_kind, starts, starts + make_interval(months => p_months), p_transaction)
  returning * into created;
  return created;
end;
$$;
revoke all on function grant_free_pass(uuid, pass_kind, text, int) from public, anon, authenticated;

create function pass_kind_for(uid uuid) returns pass_kind
language sql stable security definer set search_path = public as $$
  select case when p.role = 'host' then 'host_pass'::pass_kind else 'seeker_pass'::pass_kind end
  from profiles p where p.id = uid;
$$;
revoke all on function pass_kind_for(uuid) from public, anon, authenticated;

-- Founding members -----------------------------------------------------------
create function founding_places_left() returns table (seeker int, host int)
language sql stable security definer set search_path = public as $$
  select
    greatest(0, 30 - (select count(*) from passes where store_transaction_id like 'founding:seeker_pass:%'))::int,
    greatest(0, 30 - (select count(*) from passes where store_transaction_id like 'founding:host_pass:%'))::int;
$$;
revoke all on function founding_places_left() from public;
grant execute on function founding_places_left() to anon, authenticated;

-- Claims your free founding pass, if places are left and you've never had a pass of that kind.
create function claim_founding_pass() returns passes
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  k pass_kind;
begin
  if me is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  k := pass_kind_for(me);
  if k is null then
    raise exception 'Finish setting up your profile first.' using errcode = '42501';
  end if;
  -- One claim at a time per kind, so the 30th place can't be taken twice.
  perform pg_advisory_xact_lock(hashtext('founding:' || k::text));
  if exists (select 1 from passes where profile_id = me and kind = k) then
    raise exception 'The free founding pass is for people who haven''t had a pass yet.' using errcode = '42501';
  end if;
  if (select count(*) from passes where store_transaction_id like 'founding:' || k::text || ':%') >= 30 then
    raise exception 'All 30 free places have gone.' using errcode = '42501';
  end if;
  return grant_free_pass(me, k, 'founding:' || k::text || ':' || me::text, 3);
end;
$$;
revoke all on function claim_founding_pass() from public, anon;
grant execute on function claim_founding_pass() to authenticated;

-- Company codes --------------------------------------------------------------
-- Made by Jeff in the SQL Editor (see docs/payments-setup.md). Nobody can read this table from the app.
create table company_codes (
  code text primary key check (code = upper(code) and code ~ '^[A-Z0-9-]{4,30}$'),
  company text not null,
  places int not null check (places > 0),
  months int not null default 3 check (months between 1 and 12),
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table company_codes enable row level security;
revoke all on company_codes from anon, authenticated;

-- Uses a company code. Returns the company's name and when the pass ends.
create function redeem_company_code(p_code text) returns table (company text, ends_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c company_codes;
  k pass_kind;
  tx text;
  created passes;
begin
  if me is null then
    raise exception 'Sign in first.' using errcode = '42501';
  end if;
  k := pass_kind_for(me);
  if k is null then
    raise exception 'Finish setting up your profile first.' using errcode = '42501';
  end if;
  select * into c from company_codes where code = upper(trim(p_code));
  if not found or not c.active or (c.expires_at is not null and c.expires_at < now()) then
    raise exception 'That code isn''t valid. Check it with your company.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('company:' || c.code));
  if exists (select 1 from passes where store_transaction_id like 'company:' || c.code || ':%:' || me::text) then
    raise exception 'You''ve already used this code.' using errcode = '42501';
  end if;
  if (select count(*) from passes where store_transaction_id like 'company:' || c.code || ':%') >= c.places then
    raise exception 'All the places on this code have been used. Ask your company for more.' using errcode = '42501';
  end if;
  tx := 'company:' || c.code || ':' || k::text || ':' || me::text;
  created := grant_free_pass(me, k, tx, c.months);
  return query select c.company, created.ends_at;
end;
$$;
revoke all on function redeem_company_code(text) from public, anon;
grant execute on function redeem_company_code(text) to authenticated;

-- For Jeff: how many places each company has used.
create view company_code_usage as
select c.code, c.company, c.places,
       (select count(*) from passes p where p.store_transaction_id like 'company:' || c.code || ':%') as used,
       c.active, c.expires_at
from company_codes c;
revoke all on company_code_usage from anon, authenticated;
