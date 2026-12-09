// Turns a RevenueCat webhook event into what the database should do. No network or
// database code here, so it can be tested on its own (event.test.ts).

export type PassKind = 'seeker_pass' | 'host_pass';

export type Action =
  | { do: 'record'; profileId: string; kind: PassKind; transactionId: string; purchasedAt: string }
  | { do: 'end'; transactionId: string }
  | { do: 'ignore'; why: string };

type RevenueCatEvent = {
  type?: string;
  app_user_id?: string;
  original_app_user_id?: string;
  aliases?: string[];
  product_id?: string;
  transaction_id?: string;
  purchased_at_ms?: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Store product ids → pass kind. The same ids are set up in App Store Connect and Google Play. */
export const PRODUCTS: Record<string, PassKind> = {
  seeker_pass_3m: 'seeker_pass',
  host_pass_3m: 'host_pass',
  // A seeker who found a flat pays the difference to become a host: it gives a Host pass.
  host_upgrade_3m: 'host_pass',
};

/** RevenueCat may add a suffix such as ":p1m" (Google base plans); the part before it is the product. */
export function kindOf(productId: string | undefined): PassKind | null {
  if (!productId) return null;
  return PRODUCTS[productId.split(':')[0]] ?? null;
}

/** The app signs RevenueCat in with the Supabase user id, so the person is whichever id is a UUID. */
export function profileIdOf(e: RevenueCatEvent): string | null {
  const ids = [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])];
  return ids.find((id): id is string => typeof id === 'string' && UUID.test(id)) ?? null;
}

export function actionFor(body: unknown): Action {
  const e = (body as { event?: RevenueCatEvent } | null)?.event;
  if (!e || typeof e !== 'object') return { do: 'ignore', why: 'no event' };

  if (e.type === 'NON_RENEWING_PURCHASE') {
    const kind = kindOf(e.product_id);
    if (!kind) return { do: 'ignore', why: `unknown product ${e.product_id}` };
    const profileId = profileIdOf(e);
    if (!profileId) return { do: 'ignore', why: 'no signed-in user on the purchase' };
    if (!e.transaction_id) return { do: 'ignore', why: 'no transaction id' };
    const ms = typeof e.purchased_at_ms === 'number' ? e.purchased_at_ms : Date.now();
    return { do: 'record', profileId, kind, transactionId: e.transaction_id, purchasedAt: new Date(ms).toISOString() };
  }

  // Refunds arrive as CANCELLATION for one-off purchases too.
  if (e.type === 'CANCELLATION' && kindOf(e.product_id) && e.transaction_id) {
    return { do: 'end', transactionId: e.transaction_id };
  }

  return { do: 'ignore', why: `event ${e.type}` };
}

/** Compares the Authorization header without leaking how much of it matched. */
export function sameSecret(given: string | null, expected: string): boolean {
  if (!given || !expected) return false;
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}
