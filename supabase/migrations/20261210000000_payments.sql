-- Payments: the RevenueCat webhook (supabase/functions/revenuecat-webhook) records passes
-- through these two functions. Only the server's service role may call them; the app can't.

-- Records a 3-month pass bought in the App Store or Google Play. Safe to call twice with the
-- same transaction (RevenueCat retries): the second call changes nothing. Buying again while a
-- pass of the same kind is still running adds the 3 months after it ends, so nothing is lost.
create function record_store_pass(p_profile uuid, p_kind pass_kind, p_transaction text, p_purchased_at timestamptz)
returns passes
language plpgsql security definer set search_path = public as $$
declare
  existing passes;
  starts timestamptz;
  created passes;
begin
  select * into existing from passes where store_transaction_id = p_transaction;
  if found then
    return existing;
  end if;
  if not exists (select 1 from profiles where id = p_profile) then
    raise exception 'No profile %', p_profile using errcode = 'P0002';
  end if;
  -- One purchase at a time per person, so two arriving together can't overlap.
  perform pg_advisory_xact_lock(hashtext('pass:' || p_profile::text));
  select greatest(p_purchased_at, coalesce(max(ends_at), p_purchased_at)) into starts
  from passes where profile_id = p_profile and kind = p_kind and ends_at > p_purchased_at;
  insert into passes (profile_id, kind, starts_at, ends_at, store_transaction_id)
  values (p_profile, p_kind, starts, starts + interval '3 months', p_transaction)
  on conflict (store_transaction_id) do nothing
  returning * into created;
  if created.id is null then
    select * into created from passes where store_transaction_id = p_transaction;
  end if;
  return created;
end;
$$;

-- Ends a pass now, when the store refunds it. Returns how many passes were ended (0 or 1).
create function end_store_pass(p_transaction text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  update passes set ends_at = least(ends_at, now())
  where store_transaction_id = p_transaction and ends_at > now();
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function record_store_pass(uuid, pass_kind, text, timestamptz), end_store_pass(text)
  from public, anon, authenticated;
grant execute on function record_store_pass(uuid, pass_kind, text, timestamptz), end_store_pass(text) to service_role;
