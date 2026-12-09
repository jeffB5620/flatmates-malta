-- FOR TESTING ONLY: turns one account back into a free account by ending its passes now.
-- The opposite of give-test-pass.sql. The pass rows stay (ended), so nothing is deleted;
-- run give-test-pass.sql again to give the pass back.
--
-- 1. On the line that starts with "where u.email", replace the capital-letter placeholder between
--    the quotes with the email that account signs in with (keep the quotes).
-- 2. Paste into the Supabase SQL Editor and press Run.
-- 3. In the app, sign out of that account and sign back in so it drops the pass.

update passes x set ends_at = now()
from auth.users u
where x.profile_id = u.id
  and x.ends_at > now()
  and u.email = lower(trim('PUT-THE-EMAIL-HERE'));

-- Shows that account's passes. Every "active" should say false (no rows also means free).
select u.email, x.kind, x.ends_at, x.ends_at > now() as active
from passes x join auth.users u on u.id = x.profile_id
where u.email = lower(trim('PUT-THE-EMAIL-HERE'));
