-- APP REVIEW ACCOUNT: turns one account into the account Apple's reviewer signs in with.
-- It becomes "Alex", a person looking for a room, with a seeker pass for a year, matched with
-- Giulia (a test host from test-people.sql), and a chat with Giulia with a few messages in it.
-- Giulia is a test account nobody can sign in as, so the reviewer's messages reach no real person.
--
-- Before running: create the account in the app first (sign up as someone looking for a room),
-- and make sure test-people.sql has been run (Giulia must exist).
--
-- 1. On the line that starts with "review_email", replace the capital-letter placeholder between
--    the quotes with the review account's email (keep the quotes).
-- 2. Paste into the Supabase SQL Editor and press Run.
-- 3. In the app, sign out and sign back in to the review account so it picks everything up.
--
-- Safe to run again, for example after the reviewer skipped or blocked Giulia: it puts the
-- match and the chat back, and starts the pass again for a year. Messages are only added once.
-- Don't run remove-test-people.sql while the app is in review: it would delete Giulia.

do $$
declare
  review_email text := lower(trim('PUT-THE-REVIEW-EMAIL-HERE'));
  me uuid;
  host uuid;
  chat uuid;
begin
  select id into me from auth.users where email = review_email;
  if me is null then
    raise exception 'No account with the email %. Create it in the app first, and check the spelling.', review_email;
  end if;
  select u.id into host from auth.users u join profiles p on p.id = u.id where u.email = 'giulia@flatmates.test';
  if host is null then
    raise exception 'Giulia (giulia@flatmates.test) is missing. Run test-people.sql first.';
  end if;

  -- The profile: a seeker whose needs fit Giulia's room in Gzira.
  insert into profiles (id, role, first_name, birth_date, gender, occupation, nationality, languages, bio, interests,
    budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref,
    smoker, ok_with_smokers, has_pet, ok_with_pets, answers, last_active_at)
  values (me, 'seeker', 'Alex', '1995-05-14', 'man', 'Product manager, fintech', 'Irish', array['English'],
    'Moving to Malta in January for a new job in Sliema. Tidy, friendly, out at work most days. I like a swim after work and cooking at the weekend.',
    array['Beach', 'Food', 'Hiking'], 550, 750, array['Gzira', 'Sliema', 'Msida'], '2027-01-01', '2027-02-28', '6to12', 'mixed',
    false, false, false, true,
    '{"social":{"value":3,"importance":"medium"},"guests":{"value":3,"importance":"low"},"partners":{"value":4,"importance":"low"},"sleep":{"value":2,"importance":"medium"},"tidy":{"value":1,"importance":"high"},"noise":{"value":4,"importance":"medium"},"wfh":{"value":4,"importance":"low"},"cooking":{"value":2,"importance":"low"},"sharing":{"value":3,"importance":"low"},"fitness":{"value":2,"importance":"low"},"drinking":{"value":3,"importance":"low"}}',
    now())
  on conflict (id) do update set role = excluded.role, first_name = excluded.first_name, birth_date = excluded.birth_date,
    gender = excluded.gender, occupation = excluded.occupation, nationality = excluded.nationality,
    languages = excluded.languages, bio = excluded.bio, interests = excluded.interests,
    budget_min = excluded.budget_min, budget_max = excluded.budget_max, areas = excluded.areas,
    move_in_earliest = excluded.move_in_earliest, move_in_latest = excluded.move_in_latest, stay = excluded.stay,
    gender_pref = excluded.gender_pref, smoker = excluded.smoker, ok_with_smokers = excluded.ok_with_smokers,
    has_pet = excluded.has_pet, ok_with_pets = excluded.ok_with_pets, answers = excluded.answers,
    last_active_at = excluded.last_active_at;
  -- A seeker has no room listing (in case "I have a room" was picked when signing up).
  delete from host_details where profile_id = me;

  -- The seeker pass, free: Apple's reviewer must see the paid features without paying.
  insert into passes (profile_id, kind, starts_at, ends_at, store_transaction_id)
  values (me, 'seeker_pass', now() - interval '1 day', now() + interval '1 year', 'review-pass-' || me)
  on conflict (store_transaction_id) do update set starts_at = excluded.starts_at, ends_at = excluded.ends_at;

  -- The match: no blocks between the two, and both say Interested.
  delete from blocks where (blocker_id = me and blocked_id = host) or (blocker_id = host and blocked_id = me);
  insert into interests (from_id, to_id, status, created_at)
  values (host, me, 'interested', now() - interval '2 days'), (me, host, 'interested', now() - interval '2 days')
  on conflict (from_id, to_id) do update set status = 'interested';
  -- Giulia shows as recently active.
  update profiles set last_active_at = now() where id = host;

  -- The one-to-one chat (the same one the app would open), with both people in it.
  select c.id into chat
  from chats c
  join chat_members a on a.chat_id = c.id and a.profile_id = me
  join chat_members b on b.chat_id = c.id and b.profile_id = host
  where not c.is_group
  limit 1;
  if chat is null then
    insert into chats (is_group, created_by, created_at) values (false, me, now() - interval '1 day') returning id into chat;
  end if;
  insert into chat_members (chat_id, profile_id, accepted_at)
  values (chat, me, now() - interval '1 day'), (chat, host, now() - interval '1 day')
  on conflict (chat_id, profile_id) do update set accepted_at = coalesce(chat_members.accepted_at, excluded.accepted_at), left_at = null;

  -- A short conversation, added only the first time.
  if not exists (select 1 from messages where chat_id = chat) then
    insert into messages (chat_id, sender_id, body, created_at) values
      (chat, me, 'Hi Giulia! Your room in Gzira looks perfect. Is it still free from January?', now() - interval '1 day' + interval '0 minutes'),
      (chat, host, 'Hi Alex! Yes, it’s free from 1 January, and bills are included in the €650.', now() - interval '1 day' + interval '12 minutes'),
      (chat, me, 'Great. I’ll be working in Sliema, so Gzira would be ideal. Could I come and see it this week?', now() - interval '1 day' + interval '20 minutes'),
      (chat, host, 'Of course. Thursday at 6pm works for me. I’ll send you the address the day before.', now() - interval '1 day' + interval '31 minutes');
  end if;
end $$;

-- Shows what the review account has. One row, with every column filled in and matched = true, means done.
select u.email, p.first_name, p.role,
  (select max(x.ends_at) from passes x where x.profile_id = u.id and x.kind = 'seeker_pass') as pass_ends,
  exists (select 1 from connections c join auth.users g on g.id = c.other_id
          where c.user_id = u.id and g.email = 'giulia@flatmates.test') as matched,
  (select count(*) from messages m join chat_members cm on cm.chat_id = m.chat_id and cm.profile_id = u.id) as messages
from auth.users u join profiles p on p.id = u.id
where u.id in (select profile_id from passes where store_transaction_id like 'review-pass-%');
