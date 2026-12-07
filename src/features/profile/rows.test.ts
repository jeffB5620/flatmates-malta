/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Draft } from './draft.ts';
import { draftToRows, rowToProfile, rowsToDraftPatch, type HostRow, type ProfileRow } from './rows.ts';

const now = new Date('2026-12-07T12:00:00Z');
const ID = '11111111-1111-1111-1111-111111111111';

function draft(patch: Partial<Draft> = {}): Draft {
  return {
    role: 'seeker',
    firstName: ' Anna ',
    birthDate: '1998-05-20',
    gender: 'woman',
    occupation: 'Designer',
    nationality: 'Italian',
    bio: '',
    interests: ['Running'],
    requirements: {
      budgetMin: 500,
      budgetMax: 800,
      areas: ['Sliema', 'Gzira'],
      moveInEarliest: '2027-01-01',
      moveInLatest: '',
      stay: '6to12',
      genderPref: 'mixed',
      smoker: false,
      okWithSmokers: false,
      hasPet: false,
      okWithPets: true,
    },
    host: {
      headline: 'Sunny room near the Strand',
      area: 'Sliema',
      roomsFree: 1,
      rentPerRoom: 650,
      billsIncluded: true,
      availableFrom: '2027-02-01',
      minStayMonths: 6,
      hasHostPass: false,
      declaredAt: '2026-12-07T10:00:00.000Z',
    },
    answers: { tidy: { value: 4, importance: 'high' } },
    onboarded: false,
    interestedIds: [],
    hasPass: false,
    ...patch,
  };
}

test('a seeker saves a profile row and no host row', () => {
  const { profile, host } = draftToRows(draft(), ID, now);
  assert.equal(host, null);
  assert.equal(profile.first_name, 'Anna');
  assert.equal(profile.birth_date, '1998-05-20');
  assert.deepEqual(profile.areas, ['Sliema', 'Gzira']);
  assert.equal(profile.move_in_latest, null, 'empty dates are saved as null');
  assert.equal('verified_at' in profile, false, 'never writes server-only columns');
});

test('a host saves the room on host_details, not a budget', () => {
  const { profile, host } = draftToRows(draft({ role: 'host' }), ID, now);
  assert.equal(profile.budget_min, null);
  assert.deepEqual(profile.areas, []);
  assert.equal(host?.rent_per_room, 650);
  assert.equal(host?.lives_in_flat_declared_at, '2026-12-07T10:00:00.000Z');
});

test('saving without a date of birth or gender is refused', () => {
  assert.throws(() => draftToRows(draft({ birthDate: '' }), ID, now), /Date of birth/);
  assert.throws(() => draftToRows(draft({ gender: null }), ID, now), /Gender/);
});

test('a saved profile comes back into the draft unchanged', () => {
  const d = draft({ role: 'host' });
  const { profile, host } = draftToRows(d, ID, now);
  const patch = rowsToDraftPatch(profile as ProfileRow, host, draft());
  assert.equal(patch.firstName, 'Anna');
  assert.equal(patch.birthDate, '1998-05-20');
  assert.equal(patch.host?.headline, 'Sunny room near the Strand');
  assert.deepEqual(patch.answers, d.answers);
});

test('other people: age from birth date, photos in order, hosts need a visible room', () => {
  const seeker = draftToRows(draft(), ID, now).profile as ProfileRow;
  const p = rowToProfile(
    { ...seeker, verified_at: '2026-11-01T00:00:00Z' },
    null,
    [
      { profile_id: ID, blurhash: 'second', position: 1 },
      { profile_id: ID, blurhash: 'first', position: 0 },
      { profile_id: 'someone-else', blurhash: 'x', position: 0 },
    ],
    now,
  );
  assert.equal(p?.age, 28);
  assert.equal(p?.verified, true);
  assert.deepEqual(p?.photoHashes, ['first', 'second']);

  const { profile, host } = draftToRows(draft({ role: 'host' }), ID, now);
  assert.equal(rowToProfile(profile as ProfileRow, null, [], now), null, 'host without a live room is hidden');
  const live = rowToProfile(profile as ProfileRow, host as HostRow, [], now);
  assert.equal(live?.host?.hasHostPass, true);
  assert.deepEqual(live?.requirements.areas, ['Sliema']);
});
