-- FOR TESTING ONLY: gives one account a 3-month pass, so chat can be tried before
-- payments (RevenueCat) are connected. Real passes are written by the payment webhook.
--
-- 1. On the line that starts with "where u.email", replace the capital-letter placeholder between
--    the quotes with the email you sign in to the app with (keep the quotes).
-- 2. Paste into the Supabase SQL Editor and press Run.
-- 3. In the app, sign out and sign back in so it picks up the pass.

insert into passes (profile_id, kind, starts_at, ends_at, store_transaction_id)
select u.id, 'seeker_pass', now(), now() + interval '3 months', 'test-pass-' || u.id
from auth.users u
join profiles p on p.id = u.id
where u.email = lower(trim('PUT-YOUR-EMAIL-HERE'))
on conflict (store_transaction_id) do update set ends_at = excluded.ends_at;

-- Shows the pass, so you can check it worked (one row = done).
select u.email, x.kind, x.ends_at
from passes x join auth.users u on u.id = x.profile_id
where x.store_transaction_id like 'test-pass-%';
