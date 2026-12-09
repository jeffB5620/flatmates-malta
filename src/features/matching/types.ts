import type { MusicArtist, MusicTrack } from '../music/types.ts';

export type Role = 'seeker' | 'host';
export type Gender = 'woman' | 'man' | 'nonbinary';
export type GenderPref = 'women' | 'men' | 'mixed';
export type Stay = 'under6' | '6to12' | 'over12';
export type Importance = 'low' | 'medium' | 'high';

export const AREAS = [
  'Sliema',
  'St Julian’s',
  'Gzira',
  'Msida',
  'Swieqi',
  'San Gwann',
  'Birkirkara',
  'Valletta',
  'Floriana',
  'St Paul’s Bay',
  'Mellieha',
  'Gozo',
] as const;
export type Area = (typeof AREAS)[number];

export type QuestionId =
  | 'social'
  | 'guests'
  | 'partners'
  | 'sleep'
  | 'tidy'
  | 'noise'
  | 'wfh'
  | 'cooking'
  | 'sharing'
  | 'fitness'
  | 'drinking';

/** 1 = the question's left label, 5 = its right label. */
export type Answer = { value: 1 | 2 | 3 | 4 | 5; importance: Importance };

export type Requirements = {
  /** Monthly budget for the person's own share, in euro. Seekers only. */
  budgetMin: number;
  budgetMax: number;
  /** Empty = anywhere. Seekers only; hosts use host.area. */
  areas: Area[];
  /** ISO dates (YYYY-MM-DD). */
  moveInEarliest: string;
  moveInLatest: string;
  stay: Stay;
  genderPref: GenderPref;
  smoker: boolean;
  okWithSmokers: boolean;
  hasPet: boolean;
  okWithPets: boolean;
};

export type HostDetails = {
  headline: string;
  area: Area;
  roomsFree: number;
  rentPerRoom: number;
  billsIncluded: boolean;
  availableFrom: string;
  minStayMonths: number;
  hasHostPass: boolean;
  /** When the host confirmed they live in the flat and the landlord allows sharing (ISO timestamp). */
  declaredAt?: string;
  /** Blurhash previews of the room photos. The photos themselves open only in chat. */
  roomPhotoHashes?: string[];
};

export type RoomiePlan = 'find_flat' | 'have_flat';

/** The flat a roomie pair already has, with one room free for a third person. */
export type RoomieFlat = {
  area: Area;
  rent: number;
  billsIncluded: boolean;
  availableFrom: string;
  /** A short description of the flat and the free room. */
  notes?: string;
  /** Bedrooms in the whole flat. */
  bedrooms?: number;
};

/** Two seekers linked as roomies, looking for a third person together. */
export type RoomieLink = {
  /** Row id in the roomies table. */
  linkId: string;
  roomieId: string;
  roomieName: string;
  plan: RoomiePlan;
  /** Only when plan is 'have_flat'. */
  flat?: RoomieFlat;
};

export type Profile = {
  id: string;
  role: Role;
  firstName: string;
  age: number;
  gender: Gender;
  occupation: string;
  nationality: string;
  bio: string;
  verified: boolean;
  referencesCount: number;
  hasVideoIntro: boolean;
  /**
   * Blurhash previews of approved profile photos, in order. Everyone can see these;
   * the photos themselves are sent only once two people are connected.
   */
  photoHashes: string[];
  interests: string[];
  requirements: Requirements;
  host?: HostDetails;
  answers: Partial<Record<QuestionId, Answer>>;
  /** ISO timestamp. */
  lastActiveAt: string;
  /** Set when this person is linked with a roomie. */
  roomie?: RoomieLink;
  /** "My anthem": one song. */
  anthem?: MusicTrack;
  /** "Top artists": up to five. */
  topArtists?: MusicArtist[];
};

export type Match = {
  profile: Profile;
  /** 0–100. */
  score: number;
  strengths: string[];
  warnings: string[];
};
