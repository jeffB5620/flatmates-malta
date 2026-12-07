// Writes supabase/seed/test-people.sql: the demo people as real accounts, so the app has
// people to match with while it is being built. Run with:  npm run seed:make
// Then paste the file into the Supabase SQL Editor. Safe to run more than once.
// supabase/seed/remove-test-people.sql takes them all out again.
//
// The test accounts use @flatmates.test emails and have no password, so nobody can sign in as them.

import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

import { DEMO_INTERESTED_IN_YOU, demoProfiles } from '../src/data/demoProfiles.ts';
import type { Profile } from '../src/features/matching/types.ts';

/** Stable uuid for a demo id, so re-running updates the same people. */
export function testUserId(demoId: string): string {
  const h = createHash('md5').update(`flatmates-test:${demoId}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const arr = (xs: readonly string[]) => (xs.length ? `array[${xs.map(q).join(', ')}]::text[]` : `'{}'::text[]`);
const dateOrNull = (s: string) => (s ? `${q(s)}::date` : 'null');

/** A birth date that gives `age` today (a few months past the birthday). */
function birthDateFor(age: number, now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear() - age, now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - 100);
  return d.toISOString().slice(0, 10);
}

function personSql(p: Profile, now: Date): string {
  const id = testUserId(p.id);
  const email = `${p.id.replace(/^demo-/, '')}@flatmates.test`;
  const r = p.requirements;
  const isHost = p.role === 'host';
  const lines: string[] = [];

  lines.push(`-- ${p.firstName} (${p.role})`);
  lines.push(`insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
values ('00000000-0000-0000-0000-000000000000', ${q(id)}, 'authenticated', 'authenticated', ${q(email)}, '', now(),
  '{"provider":"email","providers":["email"]}', '{"test_person":true}', now(), now(), '', '', '', '')
on conflict (id) do nothing;`);

  const cols = {
    id: q(id),
    role: q(p.role),
    first_name: q(p.firstName),
    birth_date: `${q(birthDateFor(p.age, now))}::date`,
    gender: q(p.gender),
    occupation: q(p.occupation),
    nationality: q(p.nationality),
    bio: q(p.bio),
    interests: arr(p.interests),
    budget_min: isHost ? 'null' : String(r.budgetMin),
    budget_max: isHost ? 'null' : String(r.budgetMax),
    areas: arr(isHost ? [] : r.areas),
    move_in_earliest: isHost ? 'null' : dateOrNull(r.moveInEarliest),
    move_in_latest: isHost ? 'null' : dateOrNull(r.moveInLatest),
    stay: q(r.stay),
    gender_pref: q(r.genderPref),
    smoker: String(r.smoker),
    ok_with_smokers: String(r.okWithSmokers),
    has_pet: String(r.hasPet),
    ok_with_pets: String(r.okWithPets),
    answers: `${q(JSON.stringify(p.answers))}::jsonb`,
    verified_at: p.verified ? 'now()' : 'null',
    last_active_at: `${q(p.lastActiveAt)}::timestamptz`,
  };
  const names = Object.keys(cols);
  lines.push(`insert into profiles (${names.join(', ')})
values (${Object.values(cols).join(', ')})
on conflict (id) do update set ${names
    .filter((n) => n !== 'id')
    .map((n) => `${n} = excluded.${n}`)
    .join(', ')};`);

  if (p.host) {
    const h = p.host;
    lines.push(`insert into host_details (profile_id, headline, area, rooms_free, rent_per_room, bills_included,
  available_from, min_stay_months, lives_in_flat_declared_at, landlord_permission_declared_at)
values (${q(id)}, ${q(h.headline)}, ${q(h.area)}, ${h.roomsFree}, ${h.rentPerRoom}, ${h.billsIncluded},
  ${q(h.availableFrom)}::date, ${h.minStayMonths}, now(), now())
on conflict (profile_id) do update set headline = excluded.headline, area = excluded.area,
  rooms_free = excluded.rooms_free, rent_per_room = excluded.rent_per_room, bills_included = excluded.bills_included,
  available_from = excluded.available_from, min_stay_months = excluded.min_stay_months;`);
    // A year-long Host pass so the room shows.
    lines.push(`insert into passes (profile_id, kind, starts_at, ends_at, store_transaction_id)
values (${q(id)}, 'host_pass', now() - interval '1 day', now() + interval '1 year', ${q(`test-${p.id}-host-pass`)})
on conflict (store_transaction_id) do update set ends_at = excluded.ends_at;`);
  }

  // Blurred previews only: the files don't exist, which is fine because nobody can open them.
  lines.push(`delete from profile_photos where profile_id = ${q(id)};`);
  p.photoHashes.forEach((hash, i) => {
    lines.push(`insert into profile_photos (profile_id, storage_path, blurhash, position, approved)
values (${q(id)}, ${q(`${id}/test-${i}.jpg`)}, ${q(hash)}, ${i}, true);`);
  });
  return lines.join('\n');
}

export function testPeopleSql(now: Date = new Date()): string {
  const people = demoProfiles();
  const keen = DEMO_INTERESTED_IN_YOU.map((d) => q(testUserId(d))).join(', ');
  const allTest = people.map((p) => q(testUserId(p.id))).join(', ');
  return `-- Test people for Flatmates Malta. Made by scripts/make-test-people.ts on ${now.toISOString().slice(0, 10)}.
-- Paste into the Supabase SQL Editor and press Run. Safe to run again (for example after you finish your
-- own profile, so the "already interested" people below also say Interested in you).
-- Remove them with supabase/seed/remove-test-people.sql.

begin;

${people.map((p) => personSql(p, now)).join('\n\n')}

-- ${DEMO_INTERESTED_IN_YOU.length} test people say Interested in every real person, so saying Interested back makes a match.
insert into interests (from_id, to_id, status)
select t.id, p.id, 'interested'
from unnest(array[${keen}]::uuid[]) as t(id)
cross join profiles p
where p.id not in (${allTest})
on conflict (from_id, to_id) do nothing;

commit;
`;
}

if (import.meta.main) {
  const out = new URL('../supabase/seed/test-people.sql', import.meta.url);
  writeFileSync(out, testPeopleSql());
  console.log(`Wrote ${out.pathname}`);
}
