-- FOR TESTING ONLY: removes every block against a test person (an @flatmates.test account),
-- so they show up in the app again after you tried the Block button on them.
-- Paste this into the Supabase SQL Editor and press Run. Then close and reopen the app.

delete from blocks b
using auth.users u
where u.id = b.blocked_id and u.email like '%@flatmates.test'
returning (select first_name from profiles where id = b.blocked_id) as unblocked;
