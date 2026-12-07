// Made-up people for trying the app before the backend is connected.
// Dates are relative to today so the demo keeps working. Remove once real data flows.

import type { Answer, Profile, QuestionId } from '@/features/matching/types';
import { addWeeks, upcomingMonths } from '@/lib/dates';

/**
 * Demo people who have already said Interested in you, so tapping Interested on
 * them makes a match. In the real app this comes from the `connections` view.
 */
export const DEMO_INTERESTED_IN_YOU: readonly string[] = ['demo-giulia', 'demo-sofia', 'demo-anna'];

type A = [QuestionId, Answer['value'], Answer['importance']];

function answers(list: A[]): Profile['answers'] {
  return Object.fromEntries(list.map(([id, value, importance]) => [id, { value, importance }]));
}

function hoursAgo(h: number): string {
  return new Date(Date.now() - h * 3_600_000).toISOString();
}

export function demoProfiles(): Profile[] {
  const [, m1, m2, m3] = upcomingMonths(4).map((m) => m.value);
  const base = {
    verified: true,
    referencesCount: 0,
    hasVideoIntro: false,
    bio: '',
    photoHashes: [] as string[],
  };
  const req = (over: Partial<Profile['requirements']>): Profile['requirements'] => ({
    budgetMin: 500,
    budgetMax: 850,
    areas: [],
    moveInEarliest: m1,
    moveInLatest: addWeeks(m1, 6),
    stay: '6to12',
    genderPref: 'mixed',
    smoker: false,
    okWithSmokers: false,
    hasPet: false,
    okWithPets: true,
    ...over,
  });

  return [
    {
      ...base,
      id: 'demo-giulia',
      bio: 'Moved from Milan two years ago. I work hybrid, cook most evenings and love a Sunday swim at Exiles. Looking for someone easy-going who keeps shared spaces tidy.',
      photoHashes: ["dYLE?4tSKltS0Mj[x]j[-=fQrpfQX:j[ROj[%2fQNGfQ", "dWOokc%L?a%L.lj[xZj[H[fQV@fQ_Lj[IVj[-ofQIVfQ", "dQEWqNtSK,tS.Tj[bcj[4:fQ-4fQyZj[eSj[-:fQE2fQ"],
      role: 'host',
      firstName: 'Giulia',
      age: 29,
      gender: 'woman',
      occupation: 'UX designer, iGaming',
      nationality: 'Italian',
      referencesCount: 2,
      hasVideoIntro: true,
      interests: ['Beach', 'Food', 'Travel'],
      requirements: req({ areas: ['Gzira'] }),
      host: {
        headline: 'Bright room in Gzira, 5 min from the promenade. Looking for a tidy, friendly flatmate.',
        area: 'Gzira',
        roomsFree: 1,
        rentPerRoom: 650,
        billsIncluded: true,
        roomPhotoHashes: ["VzPj0=%1oISisl?woIoLX9oeMwWXWWn$WX%LW=WWoIWW", "VyO3:}s.sltRsl_Ns+jZW?jZR4kCWXaeWXogR.j[s+j["],
        availableFrom: m1,
        minStayMonths: 6,
        hasHostPass: true,
      },
      answers: answers([
        ['social', 3, 'medium'], ['guests', 3, 'low'], ['partners', 4, 'low'], ['sleep', 2, 'medium'],
        ['tidy', 1, 'high'], ['noise', 4, 'medium'], ['wfh', 2, 'low'], ['cooking', 2, 'low'],
        ['sharing', 3, 'low'], ['fitness', 2, 'low'], ['drinking', 3, 'low'],
      ]),
      lastActiveAt: hoursAgo(2),
    },
    {
      ...base,
      id: 'demo-tomas',
      bio: 'Chef from Valencia, so expect late finishes and very good leftovers. Quiet at home, out a lot.',
      photoHashes: ["dVK1H$%1?H%1~Bj[oyj[9ufQnOfQ^*j[M{j[-UfQIpfQ", "daJuyDtRO]tR0Mj[xvj[.8fQrWfQTLj[Vrj[xZfQR*fQ"],
      role: 'host',
      firstName: 'Tomás',
      age: 33,
      gender: 'man',
      occupation: 'Software engineer',
      nationality: 'Spanish',
      referencesCount: 1,
      interests: ['Diving', 'Sport', 'Beach'],
      requirements: req({ areas: ['Sliema'] }),
      host: {
        headline: 'Two rooms free in a Sliema seafront flat. Easy-going, likes a weekend dive.',
        area: 'Sliema',
        roomsFree: 2,
        rentPerRoom: 720,
        billsIncluded: false,
        roomPhotoHashes: ["VrN,--%Ln~S5sR_Nn#oLbcoeI9WVWXn~WX%MX9WVn#WC"],
        availableFrom: m2,
        minStayMonths: 6,
        hasHostPass: false,
      },
      answers: answers([
        ['social', 2, 'medium'], ['guests', 2, 'medium'], ['partners', 3, 'low'], ['sleep', 3, 'low'],
        ['tidy', 3, 'medium'], ['noise', 2, 'low'], ['wfh', 4, 'low'], ['cooking', 2, 'medium'],
        ['sharing', 2, 'medium'], ['fitness', 1, 'medium'], ['drinking', 2, 'low'],
      ]),
      lastActiveAt: hoursAgo(20),
    },
    {
      ...base,
      id: 'demo-anna',
      bio: 'Nurse at Mater Dei on rotating shifts. I like a calm flat, yoga and long walks along the Sliema front.',
      photoHashes: ["ddNA#Ox[t,x[~nj[SPj[9cfQr=fQ.8j[aJj[xufQNGfQ", "dLOD%%%gB?%g4=j[tmj[%#fQv{fQPXj[rVj[tSfQRifQ"],
      role: 'seeker',
      firstName: 'Anna',
      age: 26,
      gender: 'woman',
      occupation: 'Compliance analyst',
      nationality: 'Swedish',
      referencesCount: 1,
      hasVideoIntro: true,
      interests: ['Films', 'Reading', 'Hiking'],
      requirements: req({ areas: ['Sliema', 'Gzira', 'Msida'], budgetMax: 750 }),
      answers: answers([
        ['social', 5, 'high'], ['guests', 5, 'high'], ['partners', 5, 'medium'], ['sleep', 1, 'medium'],
        ['tidy', 1, 'high'], ['noise', 5, 'high'], ['wfh', 2, 'low'], ['cooking', 3, 'low'],
        ['sharing', 4, 'low'], ['fitness', 3, 'low'], ['drinking', 5, 'medium'],
      ]),
      lastActiveAt: hoursAgo(5),
    },
    {
      ...base,
      id: 'demo-luca',
      bio: 'New to Malta for a job in fintech. Into football, gaming and trying every pastizzeria on the island.',
      photoHashes: ["dZHV#kxvu5xv?wj[kDj[9afQwHfQ.Tj[ROj[-ofQIofQ", "dUNTK{%L?u%L~Uj[tQj[9wfQa0fQ~pj[IUj[-ofQEMfQ"],
      role: 'seeker',
      firstName: 'Luca',
      age: 27,
      gender: 'man',
      occupation: 'Account manager',
      nationality: 'Italian',
      interests: ['Music', 'Sport', 'Food'],
      requirements: req({ areas: ['St Julian’s', 'Sliema', 'Swieqi'], budgetMin: 600, budgetMax: 900 }),
      answers: answers([
        ['social', 1, 'high'], ['guests', 1, 'medium'], ['partners', 2, 'low'], ['sleep', 5, 'medium'],
        ['tidy', 4, 'low'], ['noise', 1, 'medium'], ['wfh', 5, 'low'], ['cooking', 2, 'low'],
        ['sharing', 2, 'low'], ['fitness', 2, 'medium'], ['drinking', 1, 'low'],
      ]),
      lastActiveAt: hoursAgo(1),
    },
    {
      ...base,
      id: 'demo-priya',
      bio: 'Data analyst, early riser, gym before work. Happy to share cooking and split a weekly shop.',
      photoHashes: ["dZPF4W%L_3%L.lj[xaj[e9fQIofQ~pj[E1j[%1fQNGfQ", "dYKUi|tScttS21j[%2j[=_fQVrfQlUj[ROj[t7fQR*fQ"],
      role: 'seeker',
      firstName: 'Priya',
      age: 31,
      gender: 'woman',
      occupation: 'Doctor, Mater Dei',
      nationality: 'Indian',
      referencesCount: 3,
      interests: ['Reading', 'Travel', 'Food'],
      requirements: req({ areas: ['Msida', 'Gzira', 'San Gwann'], genderPref: 'women', moveInEarliest: m2, moveInLatest: addWeeks(m2, 4) }),
      answers: answers([
        ['social', 4, 'medium'], ['guests', 4, 'medium'], ['partners', 5, 'low'], ['sleep', 2, 'high'],
        ['tidy', 2, 'medium'], ['noise', 4, 'high'], ['wfh', 5, 'low'], ['cooking', 1, 'medium'],
        ['sharing', 2, 'low'], ['fitness', 3, 'low'], ['drinking', 4, 'low'],
      ]),
      lastActiveAt: hoursAgo(30),
    },
    {
      ...base,
      id: 'demo-jonas',
      bio: 'Remote developer from Hamburg. Diving every weekend, otherwise headphones on and coding.',
      photoHashes: ["dcKUvJxuO]xu~Xj[Ndj[9ZfQxBfQt.j[r;j[t8fQRjfQ", "doM%ZPxttRxt~Uj[R,j[9afQsmfQ%Mj[jFj[t7fQR%fQ"],
      role: 'seeker',
      firstName: 'Jonas',
      age: 24,
      gender: 'man',
      occupation: 'Master’s student, University of Malta',
      nationality: 'German',
      verified: false,
      interests: ['Gaming', 'Music', 'Beach'],
      requirements: req({ budgetMin: 400, budgetMax: 600, areas: ['Msida', 'Birkirkara'], stay: 'over12', smoker: true, okWithSmokers: true }),
      answers: answers([
        ['social', 2, 'low'], ['guests', 2, 'low'], ['partners', 3, 'low'], ['sleep', 5, 'low'],
        ['tidy', 4, 'low'], ['noise', 2, 'low'], ['wfh', 1, 'low'], ['cooking', 4, 'low'],
        ['sharing', 3, 'low'], ['fitness', 4, 'low'], ['drinking', 2, 'low'],
      ]),
      lastActiveAt: hoursAgo(8),
    },
    {
      ...base,
      id: 'demo-sofia',
      bio: 'Marketing in iGaming. Social, but I like home to be a reset. Beach volleyball on Saturdays.',
      photoHashes: ["ddOC?H%L?u%L?^j[s:j[IBfQV?fQ_3j[IVj[%LfQIofQ", "deL#kRtRO[tR0Lj[x]j[.8fQn3fQXoj[Vrj[xafQRkfQ"],
      role: 'seeker',
      firstName: 'Sofia',
      age: 28,
      gender: 'woman',
      occupation: 'Marketing executive',
      nationality: 'Greek',
      referencesCount: 1,
      interests: ['Beach', 'Music', 'Travel', 'Food'],
      requirements: req({ areas: ['Sliema', 'St Julian’s', 'Gzira'], moveInEarliest: m1, moveInLatest: addWeeks(m3, 2) }),
      answers: answers([
        ['social', 2, 'medium'], ['guests', 3, 'low'], ['partners', 3, 'low'], ['sleep', 3, 'low'],
        ['tidy', 2, 'high'], ['noise', 3, 'medium'], ['wfh', 3, 'low'], ['cooking', 2, 'medium'],
        ['sharing', 2, 'medium'], ['fitness', 2, 'low'], ['drinking', 3, 'low'],
      ]),
      lastActiveAt: hoursAgo(3),
    },
  ];
}
