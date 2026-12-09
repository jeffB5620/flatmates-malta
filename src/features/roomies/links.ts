// Roomie links as stored in the `roomies` table (supabase/migrations/20261211000000_roomies.sql),
// turned into what the app shows. No network here, so it can be tested.

import type { Area, Profile, RoomieLink, RoomiePlan } from '../matching/types.ts';

export type RoomieRow = {
  id: string;
  requester_id: string;
  partner_id: string;
  status: 'pending' | 'accepted';
  plan: RoomiePlan;
  flat_area: string | null;
  flat_rent: number | null;
  flat_bills_included: boolean;
  flat_available_from: string | null;
  flat_notes?: string | null;
  flat_bedrooms?: number | null;
};

const otherIn = (row: RoomieRow, me: string) => (row.requester_id === me ? row.partner_id : row.requester_id);

/** An accepted row as seen by `me`, one of the two roomies. */
export function linkFor(row: RoomieRow, me: string, nameOf: (id: string) => string | undefined): RoomieLink {
  const roomieId = otherIn(row, me);
  const hasFlat = row.plan === 'have_flat' && row.flat_area && row.flat_rent && row.flat_available_from;
  return {
    linkId: row.id,
    roomieId,
    roomieName: nameOf(roomieId) ?? 'Your roomie',
    plan: row.plan,
    flat: hasFlat
      ? {
          area: row.flat_area as Area,
          rent: row.flat_rent as number,
          billsIncluded: row.flat_bills_included,
          availableFrom: row.flat_available_from as string,
          ...(row.flat_notes ? { notes: row.flat_notes } : {}),
          ...(row.flat_bedrooms ? { bedrooms: row.flat_bedrooms } : {}),
        }
      : undefined,
  };
}

/** Adds each person's roomie (accepted links only) to the people list. */
export function attachRoomies(people: Profile[], rows: RoomieRow[]): Profile[] {
  const accepted = rows.filter((r) => r.status === 'accepted');
  if (!accepted.length) return people;
  const names = new Map(people.map((p) => [p.id, p.firstName]));
  return people.map((p) => {
    const row = accepted.find((r) => r.requester_id === p.id || r.partner_id === p.id);
    return row ? { ...p, roomie: linkFor(row, p.id, (id) => names.get(id)) } : p;
  });
}

export type MyRoomies = {
  /** Your roomie, once they accepted. */
  link?: RoomieLink;
  /** Requests sent to you, with who sent them. */
  incoming: { linkId: string; fromId: string }[];
  /** Requests you sent and are waiting on. */
  outgoing: { linkId: string; toId: string }[];
};

/** Your own roomie state from the rows you can see. */
export function myRoomies(rows: RoomieRow[], me: string, nameOf: (id: string) => string | undefined): MyRoomies {
  const mine = rows.filter((r) => r.requester_id === me || r.partner_id === me);
  const accepted = mine.find((r) => r.status === 'accepted');
  return {
    link: accepted ? linkFor(accepted, me, nameOf) : undefined,
    incoming: mine
      .filter((r) => r.status === 'pending' && r.partner_id === me)
      .map((r) => ({ linkId: r.id, fromId: r.requester_id })),
    outgoing: mine
      .filter((r) => r.status === 'pending' && r.requester_id === me)
      .map((r) => ({ linkId: r.id, toId: r.partner_id })),
  };
}

/**
 * People you could ask to be your roomie: seekers you matched with who have no roomie yet
 * and no request waiting between you. Empty once you have a roomie.
 */
export function roomieCandidates(people: Profile[], matchedIds: string[], mine: MyRoomies): Profile[] {
  if (mine.link) return [];
  const pending = new Set([...mine.incoming.map((r) => r.fromId), ...mine.outgoing.map((r) => r.toId)]);
  return people.filter((p) => matchedIds.includes(p.id) && p.role === 'seeker' && !p.roomie && !pending.has(p.id));
}
