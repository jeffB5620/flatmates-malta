// Matching rules from the product spec ("Matching" and "Hosts" sections).
// Pure functions, no I/O, so the same rules can later run in a Supabase function.

import { QUESTIONS } from './questions.ts';
import type { Answer, Importance, Match, Profile, Stay } from './types.ts';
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
  const shared = viewer.interests.filter((i) => other.interests.includes(i)).length;
  const score = Math.round(Math.min(100, base + Math.min(5, shared)));
  const strengths = fits
    .sort((x, y) => y.strength - x.strength)
    .slice(0, 3)
    .map((f) => f.text);
  return { score, strengths, warnings };
}

function moveInDate(p: Profile): string {
  return p.role === 'host' && p.host ? p.host.availableFrom : p.requirements.moveInEarliest;
}

/** The viewer's match list, best first. */
export function rankMatches(viewer: Profile, candidates: Profile[], now: Date = new Date()): Match[] {
  const cutoff = now.getTime() - INACTIVE_DAYS * DAY_MS;
  const matches = candidates
    .filter((c) => Date.parse(c.lastActiveAt) >= cutoff)
    .filter((c) => passesFilters(viewer, c))
    .map((c) => ({ profile: c, ...scorePair(viewer, c) }));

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
