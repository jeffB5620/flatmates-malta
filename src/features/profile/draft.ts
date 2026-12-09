import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Answer, HostDetails, Profile, QuestionId, Requirements, Role } from '@/features/matching/types';
import type { MusicArtist, MusicTrack } from '@/features/music/types';
import { ageFrom } from '@/lib/dates';

// The profile being filled in during onboarding, saved on the phone.
// Once sign-in and Supabase are connected, this is what gets written to `profiles`.

export type Draft = {
  role: Role;
  firstName: string;
  /** ISO date (YYYY-MM-DD), '' until entered. Only the age is shown to other people. */
  birthDate: string;
  gender: Profile['gender'] | null;
  occupation: string;
  nationality: string;
  bio: string;
  interests: string[];
  requirements: Requirements;
  host: HostDetails;
  answers: Partial<Record<QuestionId, Answer>>;
  /** "My anthem" and "Top artists". Saved on their own, from the Your music screen. */
  anthem: MusicTrack | null;
  topArtists: MusicArtist[];
  onboarded: boolean;
  /** People this user tapped "Interested" on (free tier allows 3). */
  interestedIds: string[];
  /** Has the 3-month pass. Matches open only with it. Set by the payment flow (not connected yet). */
  hasPass: boolean;
};

type Actions = {
  set: (patch: Partial<Draft>) => void;
  setRequirements: (patch: Partial<Requirements>) => void;
  setHost: (patch: Partial<HostDetails>) => void;
  setAnswer: (id: QuestionId, answer: Answer) => void;
  toggleInterest: (tag: string) => void;
  markInterested: (profileId: string) => void;
  reset: () => void;
};

const initial: Draft = {
  role: 'seeker',
  firstName: '',
  birthDate: '',
  gender: null,
  occupation: '',
  nationality: '',
  bio: '',
  interests: [],
  requirements: {
    budgetMin: 500,
    budgetMax: 800,
    areas: [],
    moveInEarliest: '',
    moveInLatest: '',
    stay: '6to12',
    genderPref: 'mixed',
    smoker: false,
    okWithSmokers: false,
    hasPet: false,
    okWithPets: true,
  },
  host: {
    headline: '',
    area: 'Sliema',
    roomsFree: 1,
    rentPerRoom: 650,
    billsIncluded: false,
    availableFrom: '',
    minStayMonths: 6,
    hasHostPass: false,
  },
  answers: {},
  anthem: null,
  topArtists: [],
  onboarded: false,
  interestedIds: [],
  hasPass: false,
};

export const FREE_INTERESTED_LIMIT = 3;

export const useDraft = create<Draft & Actions>()(
  persist(
    (set) => ({
      ...initial,
      set: (patch) => set(patch),
      setRequirements: (patch) => set((s) => ({ requirements: { ...s.requirements, ...patch } })),
      setHost: (patch) => set((s) => ({ host: { ...s.host, ...patch } })),
      setAnswer: (id, answer) => set((s) => ({ answers: { ...s.answers, [id]: answer } })),
      toggleInterest: (tag) =>
        set((s) => ({
          interests: s.interests.includes(tag) ? s.interests.filter((t) => t !== tag) : [...s.interests, tag],
        })),
      markInterested: (profileId) =>
        set((s) => (s.interestedIds.includes(profileId) ? s : { interestedIds: [...s.interestedIds, profileId] })),
      reset: () => set(initial),
    }),
    { name: 'draft-profile', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** The draft as a Profile the matching engine can use. */
export function draftToProfile(d: Draft): Profile {
  return {
    id: 'me',
    role: d.role,
    firstName: d.firstName || 'You',
    age: ageFrom(d.birthDate),
    gender: d.gender ?? 'nonbinary',
    occupation: d.occupation,
    nationality: d.nationality,
    bio: d.bio,
    verified: false,
    referencesCount: 0,
    hasVideoIntro: false,
    photoHashes: [],
    interests: d.interests,
    requirements:
      d.role === 'host'
        ? {
            ...d.requirements,
            areas: [d.host.area],
            moveInEarliest: d.host.availableFrom,
            moveInLatest: d.host.availableFrom,
          }
        : d.requirements,
    host: d.role === 'host' ? d.host : undefined,
    answers: d.answers,
    anthem: d.anthem ?? undefined,
    topArtists: d.topArtists ?? [],
    lastActiveAt: new Date().toISOString(),
  };
}
