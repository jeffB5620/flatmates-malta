/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { passesFilters, rankMatches, scorePair } from './engine.ts';
import type { Profile } from './types.ts';

const NOW = new Date('2026-12-07T12:00:00Z');

function person(id: string, over: Partial<Profile> = {}, req: Partial<Profile['requirements']> = {}): Profile {
  return {
    id,
    role: 'seeker',
    firstName: id,
    age: 28,
    gender: 'woman',
    occupation: 'Analyst',
    nationality: 'Italian',
    bio: '',
    verified: true,
    referencesCount: 0,
    hasVideoIntro: false,
    photoHashes: [],
    interests: [],
    answers: {},
    lastActiveAt: '2026-12-06T09:00:00Z',
    ...over,
    requirements: {
      budgetMin: 500,
      budgetMax: 800,
      areas: ['Sliema', 'Gzira'],
      moveInEarliest: '2027-01-01',
      moveInLatest: '2027-02-01',
      stay: '6to12',
      genderPref: 'mixed',
      smoker: false,
      okWithSmokers: false,
      hasPet: false,
      okWithPets: true,
      ...req,
    },
  };
}

function host(
  id: string,
  over: Partial<NonNullable<Profile['host']>> = {},
  req: Partial<Profile['requirements']> = {},
) {
  return person(
    id,
    {
      role: 'host',
      host: {
        headline: 'Room in Gzira',
        area: 'Gzira',
        roomsFree: 1,
        rentPerRoom: 650,
        billsIncluded: true,
        availableFrom: '2027-01-15',
        minStayMonths: 6,
        hasHostPass: false,
        ...over,
      },
    },
    req,
  );
}

describe('passesFilters', () => {
  it('matches two seekers whose budget, area and dates overlap', () => {
    assert.equal(passesFilters(person('a'), person('b')), true);
  });

  it('rejects seekers with no budget overlap', () => {
    assert.equal(passesFilters(person('a'), person('b', {}, { budgetMin: 900, budgetMax: 1200 })), false);
  });

  it('rejects seekers with no area in common, but "anywhere" matches all', () => {
    assert.equal(passesFilters(person('a'), person('b', {}, { areas: ['Valletta'] })), false);
    assert.equal(passesFilters(person('a'), person('b', {}, { areas: [] })), true);
  });

  it('rejects seekers whose move-in windows do not overlap', () => {
    assert.equal(
      passesFilters(person('a'), person('b', {}, { moveInEarliest: '2027-03-01', moveInLatest: '2027-04-01' })),
      false,
    );
  });

  it('checks gender preference both ways', () => {
    const womenOnly = person('a', {}, { genderPref: 'women' });
    assert.equal(passesFilters(womenOnly, person('b', { gender: 'man' })), false);
    assert.equal(passesFilters(person('b', { gender: 'man' }), womenOnly), false);
    assert.equal(passesFilters(womenOnly, person('c', { gender: 'woman' })), true);
  });

  it('checks smoking and pets both ways', () => {
    assert.equal(passesFilters(person('a'), person('b', {}, { smoker: true })), false);
    assert.equal(passesFilters(person('a', {}, { okWithPets: false }), person('b', {}, { hasPet: true })), false);
  });

  it('matches a seeker with a host whose rent, area, date and stay fit', () => {
    assert.equal(passesFilters(person('a'), host('h')), true);
    assert.equal(passesFilters(host('h'), person('a')), true);
  });

  it('rejects a host above the seeker budget, outside their areas, too late, or with too long a minimum stay', () => {
    assert.equal(passesFilters(person('a'), host('h', { rentPerRoom: 900 })), false);
    assert.equal(passesFilters(person('a'), host('h', { area: 'Mellieha' })), false);
    assert.equal(passesFilters(person('a'), host('h', { availableFrom: '2027-03-01' })), false);
    assert.equal(passesFilters(person('a', {}, { stay: 'under6' }), host('h', { minStayMonths: 6 })), false);
  });

  it('never matches two hosts or a person with themselves', () => {
    assert.equal(passesFilters(host('h1'), host('h2')), false);
    const a = person('a');
    assert.equal(passesFilters(a, a), false);
  });
});

describe('scorePair', () => {
  it('gives 95 for identical answers and adds up to 5 for shared interests', () => {
    const answers = { social: { value: 2, importance: 'high' }, tidy: { value: 1, importance: 'medium' } } as const;
    const a = person('a', { answers, interests: ['Music', 'Beach', 'Food', 'Travel', 'Sport', 'Films'] });
    const b = person('b', { answers, interests: ['Music', 'Beach', 'Food', 'Travel', 'Sport', 'Films'] });
    assert.equal(scorePair(a, b).score, 100);
    assert.equal(scorePair(person('a', { answers }), person('b', { answers })).score, 95);
  });

  it('warns about a gap of 3 or more on a question either person marked high', () => {
    const a = person('a', { answers: { social: { value: 1, importance: 'high' } } });
    const b = person('Anna', { answers: { social: { value: 5, importance: 'low' } } });
    const { warnings, score } = scorePair(a, b);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /Anna said “I’d rather stay in with a film”/);
    assert.equal(score, 0);
  });

  it('does not warn on a big gap when both marked it low', () => {
    const a = person('a', { answers: { social: { value: 1, importance: 'low' } } });
    const b = person('b', { answers: { social: { value: 5, importance: 'low' } } });
    assert.equal(scorePair(a, b).warnings.length, 0);
  });

  it('weights high-importance questions three times as much as low', () => {
    const a = person('a', {
      answers: { social: { value: 1, importance: 'high' }, tidy: { value: 1, importance: 'low' } },
    });
    const b = person('b', {
      answers: { social: { value: 1, importance: 'low' }, tidy: { value: 5, importance: 'low' } },
    });
    // social: similarity 1, weight 3; tidy: similarity 0, weight 1 → 3/4 of 95
    assert.equal(scorePair(a, b).score, Math.round(0.75 * 95));
  });
});

describe('rankMatches', () => {
  const viewer = person('me', { answers: { social: { value: 3, importance: 'medium' } } });

  it('puts hosts first for seekers, Host pass holders above other hosts', () => {
    const list = rankMatches(
      viewer,
      [
        person('seeker', { answers: { social: { value: 3, importance: 'medium' } } }),
        host('plainHost', {}, {}),
        host('passHost', { hasHostPass: true }),
      ],
      NOW,
    );
    assert.deepEqual(
      list.map((m) => m.profile.id),
      ['passHost', 'plainHost', 'seeker'],
    );
  });

  it('hides people inactive for more than 14 days', () => {
    const list = rankMatches(viewer, [person('old', { lastActiveAt: '2026-11-01T00:00:00Z' })], NOW);
    assert.equal(list.length, 0);
  });

  it('orders equal scores by the sooner move-in date', () => {
    const list = rankMatches(
      viewer,
      [person('later', {}, { moveInEarliest: '2027-01-20' }), person('sooner', {}, { moveInEarliest: '2027-01-05' })],
      NOW,
    );
    assert.deepEqual(
      list.map((m) => m.profile.id),
      ['sooner', 'later'],
    );
  });
});

describe('move-in dates match by month', () => {
  it('matches seekers moving in on different days of the same month', () => {
    // a: 1 Jan to 1 Feb. b: from 25 Feb. February overlaps, so they still match.
    const b = person('b', {}, { moveInEarliest: '2027-02-25', moveInLatest: '2027-03-25' });
    assert.equal(passesFilters(person('a'), b), true);
  });

  it('still keeps apart seekers whose months don’t overlap', () => {
    const b = person('b', {}, { moveInEarliest: '2027-03-25', moveInLatest: '2027-04-25' });
    assert.equal(passesFilters(person('a'), b), false);
  });

  it('matches a room free later in the seeker’s last month', () => {
    assert.equal(passesFilters(person('a'), host('h', { availableFrom: '2027-02-20' })), true);
    assert.equal(passesFilters(person('a'), host('h', { availableFrom: '2027-03-01' })), false);
  });

  it('notes dates a week or more apart', () => {
    const later = person('b', { firstName: 'Bea' }, { moveInEarliest: '2027-01-20', moveInLatest: '2027-02-20' });
    const { warnings } = scorePair(person('a'), later);
    assert.ok(warnings.some((w) => w.startsWith('Dates: you from 1 Jan 2027, Bea from 20 Jan 2027')));
    const close = person('c', {}, { moveInEarliest: '2027-01-05', moveInLatest: '2027-02-05' });
    assert.ok(!scorePair(person('a'), close).warnings.some((w) => w.startsWith('Dates')));
  });
});

describe('roomies', () => {
  const link = (roomieId: string, over: Partial<NonNullable<Profile['roomie']>> = {}) => ({
    linkId: 'l',
    roomieId,
    roomieName: roomieId,
    plan: 'find_flat' as const,
    ...over,
  });
  const flat = { area: 'Sliema' as const, rent: 650, billsIncluded: true, availableFrom: '2027-01-15' };

  it('never shows you your own roomie', () => {
    const me = person('me', { roomie: link('ana') });
    const list = rankMatches(me, [person('ana', { roomie: link('me') }), person('third')], NOW);
    assert.deepEqual(
      list.map((m) => m.profile.id),
      ['third'],
    );
  });

  it('doesn’t match a pair with another pair', () => {
    const me = person('me', { roomie: link('ana') });
    const list = rankMatches(me, [person('ana', { roomie: link('me') }), person('bo', { roomie: link('cy') })], NOW);
    assert.equal(list.length, 0);
  });

  it('shows a pair with a flat to seekers it fits, not to hosts', () => {
    const pairMember = person('ana', { roomie: link('ben', { plan: 'have_flat', flat }) }, { budgetMax: 300 });
    // The pair member's own budget doesn't matter: the flat does.
    assert.equal(rankMatches(person('me'), [pairMember], NOW).length, 1);
    assert.equal(rankMatches(person('me', {}, { budgetMax: 600 }), [pairMember], NOW).length, 0);
    assert.equal(rankMatches(person('me', {}, { areas: ['Gozo'] }), [pairMember], NOW).length, 0);
    assert.equal(rankMatches(host('h'), [pairMember], NOW).length, 0);
  });

  it('checks a third person against both roomies', () => {
    const ana = person('ana', { roomie: link('ben', { plan: 'have_flat', flat }) });
    const ben = person('ben', { roomie: link('ana', { plan: 'have_flat', flat }), gender: 'man' });
    const me = person('me', {}, { genderPref: 'women' });
    assert.equal(rankMatches(me, [ana, ben], NOW).length, 0);
  });

  it('a pair looking for a flat only sees hosts with two free rooms', () => {
    const me = person('me', { roomie: link('ana') });
    assert.equal(rankMatches(me, [host('one', { roomsFree: 1, hasHostPass: true })], NOW).length, 0);
    assert.equal(rankMatches(me, [host('two', { roomsFree: 2, hasHostPass: true })], NOW).length, 1);
  });

  it('averages the score over both roomies', () => {
    const q = (value: 1 | 5) => ({ social: { value, importance: 'medium' as const } });
    const me = person('me', { answers: q(1) });
    const ana = person('ana', { answers: q(1), roomie: link('ben') });
    const ben = person('ben', { answers: q(5), roomie: link('ana') });
    const m = rankMatches(me, [ana, ben], NOW).find((x) => x.profile.id === 'ana');
    assert.equal(m?.score, Math.round((95 + 0) / 2));
  });
});
