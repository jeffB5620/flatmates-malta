// Matching rules from the product spec ("Matching" and "Hosts" sections).
// Pure functions, no I/O, so the same rules can later run in a Supabase function.

import { QUESTIONS } from './questions.ts';
import type { Answer, Importance, Match, Profile, RoomieFlat, Stay } from './types.ts';
import { daysBetween, formatDate, monthOf } from '../../lib/dates.ts';

const WEIGHT: Record<Importance, number> = { low: 1, medium: 2, high: 3 };
const STAY_MAX_MONTHS: Record<Stay, number> = { under6: 5, '6to12': 12, over12: 36 };
const INACTIVE_DAYS = 14;
const DAY_MS = 86_400_000;
/** Move-in dates this many days apart (in the same month or the next) get a note on the match. */
const DATE_GAP_NOTE_DAYS = 7;

function acceptsGender(viewer: Profile, other: Profile): boolean {
  const pref = viewer.requirements.genderPref;
  if (pref === 'mixed') return true;
  return pref === 'women' ? other.gender === 'woman' : other.gender === 'man';
}

function acceptsHabits(viewer: Profile, other: Profile): boolean {
  if (other.requirements.smoker && !viewer.requirements.okWithSmokers) return false;
  if (other.requirements.hasPet && !viewer.requirements.okWithPets) return false;
  return true;
}

function seekerFitsHost(seeker: Profile, host: Profile): boolean {
  const h = host.host;
  if (!h) return false;
  const r = seeker.requirements;
  if (r.budgetMax < h.rentPerRoom) return false;
  if (r.areas.length > 0 && !r.areas.includes(h.area)) return false;
  // By month: a later day in the same month still matches (one of them can stay somewhere else in between).
  if (monthOf(h.availableFrom) > monthOf(r.moveInLatest)) return false;
  if (STAY_MAX_MONTHS[r.stay] < h.minStayMonths) return false;
  return true;
}

function seekersFit(a: Profile, b: Profile): boolean {
  const ra = a.requirements;
  const rb = b.requirements;
  if (ra.budgetMin > rb.budgetMax || rb.budgetMin > ra.budgetMax) return false;
  if (ra.areas.length > 0 && rb.areas.length > 0 && !ra.areas.some((x) => rb.areas.includes(x))) return false;
  // By month, as for hosts: different days in the same month still match.
  if (monthOf(ra.moveInEarliest) > monthOf(rb.moveInLatest) || monthOf(rb.moveInEarliest) > monthOf(ra.moveInLatest)) {
    return false;
  }
  return true;
}

/** Hard requirements, checked both ways. */
export function passesFilters(a: Profile, b: Profile): boolean {
  if (a.id === b.id) return false;
  if (a.role === 'host' && b.role === 'host') return false;
  if (!acceptsGender(a, b) || !acceptsGender(b, a)) return false;
  if (!acceptsHabits(a, b) || !acceptsHabits(b, a)) return false;
  if (a.role === 'host') return seekerFitsHost(b, a);
  if (b.role === 'host') return seekerFitsHost(a, b);
  return seekersFit(a, b);
}

function side(answer: Answer, left: string, right: string): string {
  if (answer.value <= 2) return left;
  if (answer.value >= 4) return right;
  return 'somewhere in between';
}

/** Compatibility score 0–100 with the reasons behind it. */
export function scorePair(viewer: Profile, other: Profile): Omit<Match, 'profile'> {
  let total = 0;
  let weights = 0;
  const fits: { text: string; strength: number }[] = [];
  const warnings: string[] = [];

  for (const q of QUESTIONS) {
    const a = viewer.answers[q.id];
    const b = other.answers[q.id];
    if (!a || !b) continue;
    const diff = Math.abs(a.value - b.value);
    const similarity = 1 - diff / 4;
    const weight = Math.max(WEIGHT[a.importance], WEIGHT[b.importance]);
    total += similarity * weight;
    weights += weight;
    if (similarity >= 0.75) {
      fits.push({ text: `${q.title}: you both said “${side(a, q.left, q.right)}”`, strength: similarity * weight });
    }
    if (diff >= 3 && (a.importance === 'high' || b.importance === 'high')) {
      warnings.push(
        `${q.title}: you said “${side(a, q.left, q.right)}”, ${other.firstName} said “${side(b, q.left, q.right)}”`,
      );
    }
  }

  const mine = moveInDate(viewer);
  const theirs = moveInDate(other);
  if (mine && theirs && Math.abs(daysBetween(mine, theirs)) >= DATE_GAP_NOTE_DAYS) {
    warnings.push(
      `Dates: you from ${formatDate(mine)}, ${other.firstName} from ${formatDate(theirs)}. One of you may need somewhere to stay in between.`,
    );
  }

  const base = weights === 0 ? 0 : (total / weights) * 95;
  const theirArtists = new Set((other.topArtists ?? []).map((a) => a.id));
  const shared =
    viewer.interests.filter((i) => other.interests.includes(i)).length +
    (viewer.topArtists ?? []).filter((a) => theirArtists.has(a.id)).length;
  const score = Math.round(Math.min(100, base + Math.min(5, shared)));
  const strengths = fits
    .sort((x, y) => y.strength - x.strength)
    .slice(0, 3)
    .map((f) => f.text);
  return { score, strengths, warnings };
}

function moveInDate(p: Profile): string {
  if (p.roomie?.plan === 'have_flat' && p.roomie.flat) return p.roomie.flat.availableFrom;
  return p.role === 'host' && p.host ? p.host.availableFrom : p.requirements.moveInEarliest;
}

function seekerFitsFlat(seeker: Profile, flat: RoomieFlat): boolean {
  const r = seeker.requirements;
  if (r.budgetMax < flat.rent) return false;
  if (r.areas.length > 0 && !r.areas.includes(flat.area)) return false;
  return monthOf(flat.availableFrom) <= monthOf(r.moveInLatest);
}

function present<T>(x: T | undefined): x is T {
  return x !== undefined;
}

/**
 * Who sits on each side of a match: a person, plus their roomie when linked and loaded.
 * Roomies are two seekers looking for a third person, so a match is that third person.
 */
function sides(viewer: Profile, c: Profile, find: (id: string) => Profile | undefined) {
  const mine = [viewer, viewer.roomie ? find(viewer.roomie.roomieId) : undefined].filter(present);
  const theirs = [c, c.roomie ? find(c.roomie.roomieId) : undefined].filter(present);
  return { mine, theirs };
}

/** Hard requirements, with roomie pairs taken into account. */
export function allowedMatch(viewer: Profile, c: Profile, find: (id: string) => Profile | undefined): boolean {
  if (viewer.id === c.id || viewer.roomie?.roomieId === c.id) return false;
  const vr = viewer.roomie;
  const cr = c.roomie;
  // A pair is looking for one more person, not for another pair.
  if (vr && cr) return false;
  const { mine, theirs } = sides(viewer, c, find);
  if (vr?.plan === 'have_flat' || cr?.plan === 'have_flat') {
    // The pair's flat takes the place of a host's room; hosts don't see it.
    const flat = vr ? vr.flat : cr?.flat;
    if (!flat || viewer.role === 'host' || c.role === 'host') return false;
    const seeker = vr ? c : viewer;
    const pair = vr ? mine : theirs;
    const getsOn = pair.every(
      (p) =>
        acceptsGender(p, seeker) && acceptsGender(seeker, p) && acceptsHabits(p, seeker) && acceptsHabits(seeker, p),
    );
    return getsOn && seekerFitsFlat(seeker, flat);
  }
  if (vr || cr) {
    // A pair looking for a flat and a third person needs at least two free rooms in a host's flat.
    const host = viewer.role === 'host' ? viewer : c.role === 'host' ? c : undefined;
    if (host && (host.host?.roomsFree ?? 0) < 2) return false;
  }
  return mine.every((m) => theirs.every((t) => passesFilters(m, t)));
}

/** Score for a match: averaged over everyone on both sides when roomies are involved. */
export function scoreMatch(
  viewer: Profile,
  c: Profile,
  find: (id: string) => Profile | undefined,
): Omit<Match, 'profile'> {
  const main = scorePair(viewer, c);
  const { mine, theirs } = sides(viewer, c, find);
  if (mine.length === 1 && theirs.length === 1) return main;
  const scores = mine.flatMap((m) => theirs.map((t) => (m === viewer && t === c ? main.score : scorePair(m, t).score)));
  return { ...main, score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) };
}

/** The viewer's match list, best first. */
export function rankMatches(viewer: Profile, candidates: Profile[], now: Date = new Date()): Match[] {
  const cutoff = now.getTime() - INACTIVE_DAYS * DAY_MS;
  const byId = new Map(candidates.map((c) => [c.id, c]));
  const find = (id: string) => byId.get(id);
  const matches = candidates
    .filter((c) => Date.parse(c.lastActiveAt) >= cutoff)
    .filter((c) => allowedMatch(viewer, c, find))
    .map((c) => ({ profile: c, ...scoreMatch(viewer, c, find) }));

  const tier = (m: Match) => {
    if (viewer.role !== 'seeker' || m.profile.role !== 'host') return 2;
    return m.profile.host?.hasHostPass ? 0 : 1;
  };

  return matches.sort(
    (x, y) =>
      tier(x) - tier(y) ||
      y.score - x.score ||
      moveInDate(x.profile).localeCompare(moveInDate(y.profile)) ||
      y.profile.lastActiveAt.localeCompare(x.profile.lastActiveAt),
  );
}
