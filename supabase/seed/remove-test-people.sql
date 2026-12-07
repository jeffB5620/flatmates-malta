-- Removes every test person made by test-people.sql (accounts ending in @flatmates.test),
-- with their profiles, rooms, photos, passes and Interested. Real accounts are not touched.
-- Paste into the Supabase SQL Editor and press Run.

delete from auth.users where email like '%@flatmates.test';
