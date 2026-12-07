-- Test people for Flatmates Malta. Made by scripts/make-test-people.ts on 2026-12-07.
-- Paste into the Supabase SQL Editor and press Run. Safe to run again (for example after you finish your
-- own profile, so the "already interested" people below also say Interested in you).
-- Remove them with supabase/seed/remove-test-people.sql.

begin;

-- Giulia (host)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '84207998-a847-457c-a5cb-93670bd20bcc', 'authenticated', 'authenticated', 'giulia@flatmates.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"test_person":true}', now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into profiles (id, role, first_name, birth_date, gender, occupation, nationality, bio, interests, budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref, smoker, ok_with_smokers, has_pet, ok_with_pets, answers, verified_at, last_active_at)
values ('84207998-a847-457c-a5cb-93670bd20bcc', 'host', 'Giulia', '1997-08-29'::date, 'woman', 'UX designer, iGaming', 'Italian', 'Moved from Milan two years ago. I work hybrid, cook most evenings and love a Sunday swim at Exiles. Looking for someone easy-going who keeps shared spaces tidy.', array['Beach', 'Food', 'Travel']::text[], null, null, '{}'::text[], null, null, '6to12', 'mixed', false, false, false, true, '{"social":{"value":3,"importance":"medium"},"guests":{"value":3,"importance":"low"},"partners":{"value":4,"importance":"low"},"sleep":{"value":2,"importance":"medium"},"tidy":{"value":1,"importance":"high"},"noise":{"value":4,"importance":"medium"},"wfh":{"value":2,"importance":"low"},"cooking":{"value":2,"importance":"low"},"sharing":{"value":3,"importance":"low"},"fitness":{"value":2,"importance":"low"},"drinking":{"value":3,"importance":"low"}}'::jsonb, now(), '2026-12-07T14:13:00.723Z'::timestamptz)
on conflict (id) do update set role = excluded.role, first_name = excluded.first_name, birth_date = excluded.birth_date, gender = excluded.gender, occupation = excluded.occupation, nationality = excluded.nationality, bio = excluded.bio, interests = excluded.interests, budget_min = excluded.budget_min, budget_max = excluded.budget_max, areas = excluded.areas, move_in_earliest = excluded.move_in_earliest, move_in_latest = excluded.move_in_latest, stay = excluded.stay, gender_pref = excluded.gender_pref, smoker = excluded.smoker, ok_with_smokers = excluded.ok_with_smokers, has_pet = excluded.has_pet, ok_with_pets = excluded.ok_with_pets, answers = excluded.answers, verified_at = excluded.verified_at, last_active_at = excluded.last_active_at;
insert into host_details (profile_id, headline, area, rooms_free, rent_per_room, bills_included,
  available_from, min_stay_months, lives_in_flat_declared_at, landlord_permission_declared_at)
values ('84207998-a847-457c-a5cb-93670bd20bcc', 'Bright room in Gzira, 5 min from the promenade. Looking for a tidy, friendly flatmate.', 'Gzira', 1, 650, true,
  '2027-01-01'::date, 6, now(), now())
on conflict (profile_id) do update set headline = excluded.headline, area = excluded.area,
  rooms_free = excluded.rooms_free, rent_per_room = excluded.rent_per_room, bills_included = excluded.bills_included,
  available_from = excluded.available_from, min_stay_months = excluded.min_stay_months;
insert into passes (profile_id, kind, starts_at, ends_at, store_transaction_id)
values ('84207998-a847-457c-a5cb-93670bd20bcc', 'host_pass', now() - interval '1 day', now() + interval '1 year', 'test-demo-giulia-host-pass')
on conflict (store_transaction_id) do update set ends_at = excluded.ends_at;
delete from profile_photos where profile_id = '84207998-a847-457c-a5cb-93670bd20bcc';
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('84207998-a847-457c-a5cb-93670bd20bcc', '84207998-a847-457c-a5cb-93670bd20bcc/test-0.jpg', 'dYLE?4tSKltS0Mj[x]j[-=fQrpfQX:j[ROj[%2fQNGfQ', 0, true);
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('84207998-a847-457c-a5cb-93670bd20bcc', '84207998-a847-457c-a5cb-93670bd20bcc/test-1.jpg', 'dWOokc%L?a%L.lj[xZj[H[fQV@fQ_Lj[IVj[-ofQIVfQ', 1, true);
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('84207998-a847-457c-a5cb-93670bd20bcc', '84207998-a847-457c-a5cb-93670bd20bcc/test-2.jpg', 'dQEWqNtSK,tS.Tj[bcj[4:fQ-4fQyZj[eSj[-:fQE2fQ', 2, true);

-- Tomás (host)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', 'e2c6a545-d020-4089-a023-4b266fad3b12', 'authenticated', 'authenticated', 'tomas@flatmates.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"test_person":true}', now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into profiles (id, role, first_name, birth_date, gender, occupation, nationality, bio, interests, budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref, smoker, ok_with_smokers, has_pet, ok_with_pets, answers, verified_at, last_active_at)
values ('e2c6a545-d020-4089-a023-4b266fad3b12', 'host', 'Tomás', '1993-08-29'::date, 'man', 'Software engineer', 'Spanish', 'Chef from Valencia, so expect late finishes and very good leftovers. Quiet at home, out a lot.', array['Diving', 'Sport', 'Beach']::text[], null, null, '{}'::text[], null, null, '6to12', 'mixed', false, false, false, true, '{"social":{"value":2,"importance":"medium"},"guests":{"value":2,"importance":"medium"},"partners":{"value":3,"importance":"low"},"sleep":{"value":3,"importance":"low"},"tidy":{"value":3,"importance":"medium"},"noise":{"value":2,"importance":"low"},"wfh":{"value":4,"importance":"low"},"cooking":{"value":2,"importance":"medium"},"sharing":{"value":2,"importance":"medium"},"fitness":{"value":1,"importance":"medium"},"drinking":{"value":2,"importance":"low"}}'::jsonb, now(), '2026-12-06T20:13:00.723Z'::timestamptz)
on conflict (id) do update set role = excluded.role, first_name = excluded.first_name, birth_date = excluded.birth_date, gender = excluded.gender, occupation = excluded.occupation, nationality = excluded.nationality, bio = excluded.bio, interests = excluded.interests, budget_min = excluded.budget_min, budget_max = excluded.budget_max, areas = excluded.areas, move_in_earliest = excluded.move_in_earliest, move_in_latest = excluded.move_in_latest, stay = excluded.stay, gender_pref = excluded.gender_pref, smoker = excluded.smoker, ok_with_smokers = excluded.ok_with_smokers, has_pet = excluded.has_pet, ok_with_pets = excluded.ok_with_pets, answers = excluded.answers, verified_at = excluded.verified_at, last_active_at = excluded.last_active_at;
insert into host_details (profile_id, headline, area, rooms_free, rent_per_room, bills_included,
  available_from, min_stay_months, lives_in_flat_declared_at, landlord_permission_declared_at)
values ('e2c6a545-d020-4089-a023-4b266fad3b12', 'Two rooms free in a Sliema seafront flat. Easy-going, likes a weekend dive.', 'Sliema', 2, 720, false,
  '2027-02-01'::date, 6, now(), now())
on conflict (profile_id) do update set headline = excluded.headline, area = excluded.area,
  rooms_free = excluded.rooms_free, rent_per_room = excluded.rent_per_room, bills_included = excluded.bills_included,
  available_from = excluded.available_from, min_stay_months = excluded.min_stay_months;
insert into passes (profile_id, kind, starts_at, ends_at, store_transaction_id)
values ('e2c6a545-d020-4089-a023-4b266fad3b12', 'host_pass', now() - interval '1 day', now() + interval '1 year', 'test-demo-tomas-host-pass')
on conflict (store_transaction_id) do update set ends_at = excluded.ends_at;
delete from profile_photos where profile_id = 'e2c6a545-d020-4089-a023-4b266fad3b12';
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('e2c6a545-d020-4089-a023-4b266fad3b12', 'e2c6a545-d020-4089-a023-4b266fad3b12/test-0.jpg', 'dVK1H$%1?H%1~Bj[oyj[9ufQnOfQ^*j[M{j[-UfQIpfQ', 0, true);
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('e2c6a545-d020-4089-a023-4b266fad3b12', 'e2c6a545-d020-4089-a023-4b266fad3b12/test-1.jpg', 'daJuyDtRO]tR0Mj[xvj[.8fQrWfQTLj[Vrj[xZfQR*fQ', 1, true);

-- Anna (seeker)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', 'c6cabfe0-4863-4beb-a432-985547ec7d9a', 'authenticated', 'authenticated', 'anna@flatmates.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"test_person":true}', now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into profiles (id, role, first_name, birth_date, gender, occupation, nationality, bio, interests, budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref, smoker, ok_with_smokers, has_pet, ok_with_pets, answers, verified_at, last_active_at)
values ('c6cabfe0-4863-4beb-a432-985547ec7d9a', 'seeker', 'Anna', '2000-08-29'::date, 'woman', 'Compliance analyst', 'Swedish', 'Nurse at Mater Dei on rotating shifts. I like a calm flat, yoga and long walks along the Sliema front.', array['Films', 'Reading', 'Hiking']::text[], 500, 750, array['Sliema', 'Gzira', 'Msida']::text[], '2027-01-01'::date, '2027-02-12'::date, '6to12', 'mixed', false, false, false, true, '{"social":{"value":5,"importance":"high"},"guests":{"value":5,"importance":"high"},"partners":{"value":5,"importance":"medium"},"sleep":{"value":1,"importance":"medium"},"tidy":{"value":1,"importance":"high"},"noise":{"value":5,"importance":"high"},"wfh":{"value":2,"importance":"low"},"cooking":{"value":3,"importance":"low"},"sharing":{"value":4,"importance":"low"},"fitness":{"value":3,"importance":"low"},"drinking":{"value":5,"importance":"medium"}}'::jsonb, now(), '2026-12-07T11:13:00.723Z'::timestamptz)
on conflict (id) do update set role = excluded.role, first_name = excluded.first_name, birth_date = excluded.birth_date, gender = excluded.gender, occupation = excluded.occupation, nationality = excluded.nationality, bio = excluded.bio, interests = excluded.interests, budget_min = excluded.budget_min, budget_max = excluded.budget_max, areas = excluded.areas, move_in_earliest = excluded.move_in_earliest, move_in_latest = excluded.move_in_latest, stay = excluded.stay, gender_pref = excluded.gender_pref, smoker = excluded.smoker, ok_with_smokers = excluded.ok_with_smokers, has_pet = excluded.has_pet, ok_with_pets = excluded.ok_with_pets, answers = excluded.answers, verified_at = excluded.verified_at, last_active_at = excluded.last_active_at;
delete from profile_photos where profile_id = 'c6cabfe0-4863-4beb-a432-985547ec7d9a';
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('c6cabfe0-4863-4beb-a432-985547ec7d9a', 'c6cabfe0-4863-4beb-a432-985547ec7d9a/test-0.jpg', 'ddNA#Ox[t,x[~nj[SPj[9cfQr=fQ.8j[aJj[xufQNGfQ', 0, true);
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('c6cabfe0-4863-4beb-a432-985547ec7d9a', 'c6cabfe0-4863-4beb-a432-985547ec7d9a/test-1.jpg', 'dLOD%%%gB?%g4=j[tmj[%#fQv{fQPXj[rVj[tSfQRifQ', 1, true);

-- Luca (seeker)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', 'd94a912e-4a90-410b-a92a-da19359137c4', 'authenticated', 'authenticated', 'luca@flatmates.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"test_person":true}', now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into profiles (id, role, first_name, birth_date, gender, occupation, nationality, bio, interests, budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref, smoker, ok_with_smokers, has_pet, ok_with_pets, answers, verified_at, last_active_at)
values ('d94a912e-4a90-410b-a92a-da19359137c4', 'seeker', 'Luca', '1999-08-29'::date, 'man', 'Account manager', 'Italian', 'New to Malta for a job in fintech. Into football, gaming and trying every pastizzeria on the island.', array['Music', 'Sport', 'Food']::text[], 600, 900, array['St Julian’s', 'Sliema', 'Swieqi']::text[], '2027-01-01'::date, '2027-02-12'::date, '6to12', 'mixed', false, false, false, true, '{"social":{"value":1,"importance":"high"},"guests":{"value":1,"importance":"medium"},"partners":{"value":2,"importance":"low"},"sleep":{"value":5,"importance":"medium"},"tidy":{"value":4,"importance":"low"},"noise":{"value":1,"importance":"medium"},"wfh":{"value":5,"importance":"low"},"cooking":{"value":2,"importance":"low"},"sharing":{"value":2,"importance":"low"},"fitness":{"value":2,"importance":"medium"},"drinking":{"value":1,"importance":"low"}}'::jsonb, now(), '2026-12-07T15:13:00.723Z'::timestamptz)
on conflict (id) do update set role = excluded.role, first_name = excluded.first_name, birth_date = excluded.birth_date, gender = excluded.gender, occupation = excluded.occupation, nationality = excluded.nationality, bio = excluded.bio, interests = excluded.interests, budget_min = excluded.budget_min, budget_max = excluded.budget_max, areas = excluded.areas, move_in_earliest = excluded.move_in_earliest, move_in_latest = excluded.move_in_latest, stay = excluded.stay, gender_pref = excluded.gender_pref, smoker = excluded.smoker, ok_with_smokers = excluded.ok_with_smokers, has_pet = excluded.has_pet, ok_with_pets = excluded.ok_with_pets, answers = excluded.answers, verified_at = excluded.verified_at, last_active_at = excluded.last_active_at;
delete from profile_photos where profile_id = 'd94a912e-4a90-410b-a92a-da19359137c4';
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('d94a912e-4a90-410b-a92a-da19359137c4', 'd94a912e-4a90-410b-a92a-da19359137c4/test-0.jpg', 'dZHV#kxvu5xv?wj[kDj[9afQwHfQ.Tj[ROj[-ofQIofQ', 0, true);
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('d94a912e-4a90-410b-a92a-da19359137c4', 'd94a912e-4a90-410b-a92a-da19359137c4/test-1.jpg', 'dUNTK{%L?u%L~Uj[tQj[9wfQa0fQ~pj[IUj[-ofQEMfQ', 1, true);

-- Priya (seeker)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '7c6fc098-1598-4966-aa4f-530743f8c593', 'authenticated', 'authenticated', 'priya@flatmates.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"test_person":true}', now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into profiles (id, role, first_name, birth_date, gender, occupation, nationality, bio, interests, budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref, smoker, ok_with_smokers, has_pet, ok_with_pets, answers, verified_at, last_active_at)
values ('7c6fc098-1598-4966-aa4f-530743f8c593', 'seeker', 'Priya', '1995-08-29'::date, 'woman', 'Doctor, Mater Dei', 'Indian', 'Data analyst, early riser, gym before work. Happy to share cooking and split a weekly shop.', array['Reading', 'Travel', 'Food']::text[], 500, 850, array['Msida', 'Gzira', 'San Gwann']::text[], '2027-02-01'::date, '2027-03-01'::date, '6to12', 'women', false, false, false, true, '{"social":{"value":4,"importance":"medium"},"guests":{"value":4,"importance":"medium"},"partners":{"value":5,"importance":"low"},"sleep":{"value":2,"importance":"high"},"tidy":{"value":2,"importance":"medium"},"noise":{"value":4,"importance":"high"},"wfh":{"value":5,"importance":"low"},"cooking":{"value":1,"importance":"medium"},"sharing":{"value":2,"importance":"low"},"fitness":{"value":3,"importance":"low"},"drinking":{"value":4,"importance":"low"}}'::jsonb, now(), '2026-12-06T10:13:00.723Z'::timestamptz)
on conflict (id) do update set role = excluded.role, first_name = excluded.first_name, birth_date = excluded.birth_date, gender = excluded.gender, occupation = excluded.occupation, nationality = excluded.nationality, bio = excluded.bio, interests = excluded.interests, budget_min = excluded.budget_min, budget_max = excluded.budget_max, areas = excluded.areas, move_in_earliest = excluded.move_in_earliest, move_in_latest = excluded.move_in_latest, stay = excluded.stay, gender_pref = excluded.gender_pref, smoker = excluded.smoker, ok_with_smokers = excluded.ok_with_smokers, has_pet = excluded.has_pet, ok_with_pets = excluded.ok_with_pets, answers = excluded.answers, verified_at = excluded.verified_at, last_active_at = excluded.last_active_at;
delete from profile_photos where profile_id = '7c6fc098-1598-4966-aa4f-530743f8c593';
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('7c6fc098-1598-4966-aa4f-530743f8c593', '7c6fc098-1598-4966-aa4f-530743f8c593/test-0.jpg', 'dZPF4W%L_3%L.lj[xaj[e9fQIofQ~pj[E1j[%1fQNGfQ', 0, true);
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('7c6fc098-1598-4966-aa4f-530743f8c593', '7c6fc098-1598-4966-aa4f-530743f8c593/test-1.jpg', 'dYKUi|tScttS21j[%2j[=_fQVrfQlUj[ROj[t7fQR*fQ', 1, true);

-- Jonas (seeker)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', 'f8fe313b-199e-4f26-aba2-6df52632bbae', 'authenticated', 'authenticated', 'jonas@flatmates.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"test_person":true}', now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into profiles (id, role, first_name, birth_date, gender, occupation, nationality, bio, interests, budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref, smoker, ok_with_smokers, has_pet, ok_with_pets, answers, verified_at, last_active_at)
values ('f8fe313b-199e-4f26-aba2-6df52632bbae', 'seeker', 'Jonas', '2002-08-29'::date, 'man', 'Master’s student, University of Malta', 'German', 'Remote developer from Hamburg. Diving every weekend, otherwise headphones on and coding.', array['Gaming', 'Music', 'Beach']::text[], 400, 600, array['Msida', 'Birkirkara']::text[], '2027-01-01'::date, '2027-02-12'::date, 'over12', 'mixed', true, true, false, true, '{"social":{"value":2,"importance":"low"},"guests":{"value":2,"importance":"low"},"partners":{"value":3,"importance":"low"},"sleep":{"value":5,"importance":"low"},"tidy":{"value":4,"importance":"low"},"noise":{"value":2,"importance":"low"},"wfh":{"value":1,"importance":"low"},"cooking":{"value":4,"importance":"low"},"sharing":{"value":3,"importance":"low"},"fitness":{"value":4,"importance":"low"},"drinking":{"value":2,"importance":"low"}}'::jsonb, null, '2026-12-07T08:13:00.723Z'::timestamptz)
on conflict (id) do update set role = excluded.role, first_name = excluded.first_name, birth_date = excluded.birth_date, gender = excluded.gender, occupation = excluded.occupation, nationality = excluded.nationality, bio = excluded.bio, interests = excluded.interests, budget_min = excluded.budget_min, budget_max = excluded.budget_max, areas = excluded.areas, move_in_earliest = excluded.move_in_earliest, move_in_latest = excluded.move_in_latest, stay = excluded.stay, gender_pref = excluded.gender_pref, smoker = excluded.smoker, ok_with_smokers = excluded.ok_with_smokers, has_pet = excluded.has_pet, ok_with_pets = excluded.ok_with_pets, answers = excluded.answers, verified_at = excluded.verified_at, last_active_at = excluded.last_active_at;
delete from profile_photos where profile_id = 'f8fe313b-199e-4f26-aba2-6df52632bbae';
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('f8fe313b-199e-4f26-aba2-6df52632bbae', 'f8fe313b-199e-4f26-aba2-6df52632bbae/test-0.jpg', 'dcKUvJxuO]xu~Xj[Ndj[9ZfQxBfQt.j[r;j[t8fQRjfQ', 0, true);
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('f8fe313b-199e-4f26-aba2-6df52632bbae', 'f8fe313b-199e-4f26-aba2-6df52632bbae/test-1.jpg', 'doM%ZPxttRxt~Uj[R,j[9afQsmfQ%Mj[jFj[t7fQR%fQ', 1, true);

-- Sofia (seeker)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', '4be7717a-4ea2-4dee-a259-7571f344215e', 'authenticated', 'authenticated', 'sofia@flatmates.test', '', now(),
  '{"provider":"email","providers":["email"]}', '{"test_person":true}', now(), now(), '', '', '', '')
on conflict (id) do nothing;
insert into profiles (id, role, first_name, birth_date, gender, occupation, nationality, bio, interests, budget_min, budget_max, areas, move_in_earliest, move_in_latest, stay, gender_pref, smoker, ok_with_smokers, has_pet, ok_with_pets, answers, verified_at, last_active_at)
values ('4be7717a-4ea2-4dee-a259-7571f344215e', 'seeker', 'Sofia', '1998-08-29'::date, 'woman', 'Marketing executive', 'Greek', 'Marketing in iGaming. Social, but I like home to be a reset. Beach volleyball on Saturdays.', array['Beach', 'Music', 'Travel', 'Food']::text[], 500, 850, array['Sliema', 'St Julian’s', 'Gzira']::text[], '2027-01-01'::date, '2027-03-15'::date, '6to12', 'mixed', false, false, false, true, '{"social":{"value":2,"importance":"medium"},"guests":{"value":3,"importance":"low"},"partners":{"value":3,"importance":"low"},"sleep":{"value":3,"importance":"low"},"tidy":{"value":2,"importance":"high"},"noise":{"value":3,"importance":"medium"},"wfh":{"value":3,"importance":"low"},"cooking":{"value":2,"importance":"medium"},"sharing":{"value":2,"importance":"medium"},"fitness":{"value":2,"importance":"low"},"drinking":{"value":3,"importance":"low"}}'::jsonb, now(), '2026-12-07T13:13:00.723Z'::timestamptz)
on conflict (id) do update set role = excluded.role, first_name = excluded.first_name, birth_date = excluded.birth_date, gender = excluded.gender, occupation = excluded.occupation, nationality = excluded.nationality, bio = excluded.bio, interests = excluded.interests, budget_min = excluded.budget_min, budget_max = excluded.budget_max, areas = excluded.areas, move_in_earliest = excluded.move_in_earliest, move_in_latest = excluded.move_in_latest, stay = excluded.stay, gender_pref = excluded.gender_pref, smoker = excluded.smoker, ok_with_smokers = excluded.ok_with_smokers, has_pet = excluded.has_pet, ok_with_pets = excluded.ok_with_pets, answers = excluded.answers, verified_at = excluded.verified_at, last_active_at = excluded.last_active_at;
delete from profile_photos where profile_id = '4be7717a-4ea2-4dee-a259-7571f344215e';
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('4be7717a-4ea2-4dee-a259-7571f344215e', '4be7717a-4ea2-4dee-a259-7571f344215e/test-0.jpg', 'ddOC?H%L?u%L?^j[s:j[IBfQV?fQ_3j[IVj[%LfQIofQ', 0, true);
insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values ('4be7717a-4ea2-4dee-a259-7571f344215e', '4be7717a-4ea2-4dee-a259-7571f344215e/test-1.jpg', 'deL#kRtRO[tR0Lj[x]j[.8fQn3fQXoj[Vrj[xafQRkfQ', 1, true);

-- 3 test people say Interested in every real person, so saying Interested back makes a match.
insert into interests (from_id, to_id, status)
select t.id, p.id, 'interested'
from unnest(array['84207998-a847-457c-a5cb-93670bd20bcc', '4be7717a-4ea2-4dee-a259-7571f344215e', 'c6cabfe0-4863-4beb-a432-985547ec7d9a']::uuid[]) as t(id)
cross join profiles p
where p.id not in ('84207998-a847-457c-a5cb-93670bd20bcc', 'e2c6a545-d020-4089-a023-4b266fad3b12', 'c6cabfe0-4863-4beb-a432-985547ec7d9a', 'd94a912e-4a90-410b-a92a-da19359137c4', '7c6fc098-1598-4966-aa4f-530743f8c593', 'f8fe313b-199e-4f26-aba2-6df52632bbae', '4be7717a-4ea2-4dee-a259-7571f344215e')
on conflict (from_id, to_id) do nothing;

commit;
