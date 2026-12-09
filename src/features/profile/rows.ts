// Converts between the app's profile shapes and the Supabase tables
// (supabase/migrations/20261207000000_initial.sql). No network here, so it can be tested.

import type { Area, Gender, GenderPref, HostDetails, Profile, Requirements, Role, Stay } from '../matching/types.ts';
import { ageFrom } from '../../lib/dates.ts';
import { asArtists, asTrack } from '../music/types.ts';

import type { Draft } from './draft.ts';

export type ProfileRow = {
  id: string;
  role: Role;
  first_name: string;
  birth_date: string;
  gender: Gender;
  occupation: string;
  nationality: string;
  bio: string;
  interests: string[];
  budget_min: number | null;
  budget_max: number | null;
  areas: string[];
  move_in_earliest: string | null;
  move_in_latest: string | null;
  stay: Stay;
  gender_pref: GenderPref;
  smoker: boolean;
  ok_with_smokers: boolean;
  has_pet: boolean;
  ok_with_pets: boolean;
  answers: Profile['answers'];
  // Saved on their own (saveMyMusic), not with the rest of the profile:
  anthem?: unknown;
  top_artists?: unknown;
  // Read-only, set by the server:
  verified_at?: string | null;
  video_intro_path?: string | null;
  last_active_at?: string;
};

export type HostRow = {
  profile_id: string;
  headline: string;
  area: string;
  rooms_free: number;
  rent_per_room: number;
  bills_included: boolean;
  available_from: string;
  min_stay_months: number;
  lives_in_flat_declared_at: string;
  landlord_permission_declared_at: string;
};

export type PhotoRow = { profile_id: string; blurhash: string; position: number };

/** Columns the app is allowed to write (see the grants in the migration). */
export type WritableProfileRow = Omit<
  ProfileRow,
  'verified_at' | 'video_intro_path' | 'last_active_at' | 'anthem' | 'top_artists'
>;

const orNull = (s: string) => (s ? s : null);

/** The draft as rows to save. Hosts also get a host_details row. */
export function draftToRows(
  d: Draft,
  userId: string,
  now: Date = new Date(),
): {
  profile: WritableProfileRow;
  host: HostRow | null;
} {
  if (!d.gender) throw new Error('Gender is missing');
  if (!d.birthDate) throw new Error('Date of birth is missing');
  const r = d.requirements;
  const isHost = d.role === 'host';
  const profile: WritableProfileRow = {
    id: userId,
    role: d.role,
    first_name: d.firstName.trim(),
    birth_date: d.birthDate,
    gender: d.gender,
    occupation: d.occupation.trim(),
    nationality: d.nationality.trim(),
    bio: d.bio.trim(),
    interests: d.interests,
    // Hosts don't have a budget or wanted areas: their room's rent and area are on host_details.
    budget_min: isHost ? null : r.budgetMin,
    budget_max: isHost ? null : r.budgetMax,
    areas: isHost ? [] : r.areas,
    move_in_earliest: isHost ? null : orNull(r.moveInEarliest),
    move_in_latest: isHost ? null : orNull(r.moveInLatest),
    stay: r.stay,
    gender_pref: r.genderPref,
    smoker: r.smoker,
    ok_with_smokers: r.okWithSmokers,
    has_pet: r.hasPet,
    ok_with_pets: r.okWithPets,
    answers: d.answers,
  };
  const h = d.host;
  const declaredAt = h.declaredAt ?? now.toISOString();
  const host: HostRow | null = isHost
    ? {
        profile_id: userId,
        headline: h.headline.trim(),
        area: h.area,
        rooms_free: h.roomsFree,
        rent_per_room: h.rentPerRoom,
        bills_included: h.billsIncluded,
        available_from: h.availableFrom,
        min_stay_months: h.minStayMonths,
        lives_in_flat_declared_at: declaredAt,
        landlord_permission_declared_at: declaredAt,
      }
    : null;
  return { profile, host };
}

function requirementsFrom(row: ProfileRow, fallback: Requirements): Requirements {
  return {
    budgetMin: row.budget_min ?? fallback.budgetMin,
    budgetMax: row.budget_max ?? fallback.budgetMax,
    areas: row.areas as Area[],
    moveInEarliest: row.move_in_earliest ?? '',
    moveInLatest: row.move_in_latest ?? '',
    stay: row.stay,
    genderPref: row.gender_pref,
    smoker: row.smoker,
    okWithSmokers: row.ok_with_smokers,
    hasPet: row.has_pet,
    okWithPets: row.ok_with_pets,
  };
}

function hostFrom(row: HostRow, hasHostPass: boolean): HostDetails {
  return {
    headline: row.headline,
    area: row.area as Area,
    roomsFree: row.rooms_free,
    rentPerRoom: row.rent_per_room,
    billsIncluded: row.bills_included,
    availableFrom: row.available_from,
    minStayMonths: row.min_stay_months,
    hasHostPass,
    declaredAt: row.lives_in_flat_declared_at,
  };
}

/** Your own saved profile, back into the draft (after signing in on a phone). */
export function rowsToDraftPatch(row: ProfileRow, host: HostRow | null, current: Draft): Partial<Draft> {
  return {
    role: row.role,
    firstName: row.first_name,
    birthDate: row.birth_date,
    gender: row.gender,
    occupation: row.occupation,
    nationality: row.nationality,
    bio: row.bio,
    interests: row.interests,
    requirements: requirementsFrom(row, current.requirements),
    host: host ? hostFrom(host, current.host.hasHostPass) : current.host,
    answers: row.answers ?? {},
    anthem: asTrack(row.anthem),
    topArtists: asArtists(row.top_artists),
  };
}

/**
 * Someone else's profile as the matching engine sees it. Returns null for a host whose
 * room isn't visible (not verified or no Host pass yet): their room isn't live, so they
 * aren't shown at all.
 */
export function rowToProfile(
  row: ProfileRow,
  host: HostRow | null,
  photos: PhotoRow[],
  now: Date = new Date(),
): Profile | null {
  if (row.role === 'host' && !host) return null;
  const requirements = requirementsFrom(row, {
    budgetMin: 0,
    budgetMax: 0,
    areas: [],
    moveInEarliest: '',
    moveInLatest: '',
    stay: row.stay,
    genderPref: row.gender_pref,
    smoker: row.smoker,
    okWithSmokers: row.ok_with_smokers,
    hasPet: row.has_pet,
    okWithPets: row.ok_with_pets,
  });
  return {
    id: row.id,
    role: row.role,
    firstName: row.first_name,
    age: ageFrom(row.birth_date, now),
    gender: row.gender,
    occupation: row.occupation,
    nationality: row.nationality,
    bio: row.bio,
    verified: Boolean(row.verified_at),
    referencesCount: 0,
    hasVideoIntro: Boolean(row.video_intro_path),
    photoHashes: photos
      .filter((p) => p.profile_id === row.id)
      .sort((a, b) => a.position - b.position)
      .map((p) => p.blurhash),
    interests: row.interests,
    // A host row is only visible once the Host pass is active, so a visible one means it's paid.
    requirements: host
      ? {
          ...requirements,
          areas: [host.area as Area],
          moveInEarliest: host.available_from,
          moveInLatest: host.available_from,
        }
      : requirements,
    host: host ? hostFrom(host, true) : undefined,
    answers: row.answers ?? {},
    anthem: asTrack(row.anthem) ?? undefined,
    topArtists: asArtists(row.top_artists),
    lastActiveAt: row.last_active_at ?? now.toISOString(),
  };
}
