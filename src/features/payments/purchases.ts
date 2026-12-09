import { Platform } from 'react-native';
import type PurchasesType from 'react-native-purchases';
import type { PurchasesStoreProduct } from 'react-native-purchases';

import { useAuth } from '@/features/auth/store';
import { refreshMyPasses } from '@/features/profile/sync';
import { supabase } from '@/lib/supabase';

// In-app purchase of the 3-month passes, through RevenueCat (App Store and Google Play).
// The store tells RevenueCat, RevenueCat tells our server (supabase/functions/revenuecat-webhook),
// and the server records the pass. The app never records a pass itself: after paying it waits
// for the pass to appear in the database.

/** 'upgrade': a Host pass for someone who already has a seeker pass, at the difference in price. */
export type PassKind = 'seeker' | 'host' | 'upgrade';

/** Store product ids. The same ids are set up in App Store Connect, Google Play and the webhook. */
export const PRODUCT_IDS: Record<PassKind, string> = {
  seeker: 'seeker_pass_3m',
  host: 'host_pass_3m',
  upgrade: 'host_upgrade_3m',
};

const API_KEY = Platform.select({
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
});

function realAccountId(): string | null {
  const account = useAuth.getState().account;
  return supabase && account && !account.demo ? account.id : null;
}

/** True when real payments can be taken: a store key is set and a real (not demo) account is signed in. */
export function paymentsLive(): boolean {
  return !!API_KEY && Platform.OS !== 'web' && !!realAccountId();
}

let configuredFor: string | null = null;

/** Loads RevenueCat only when it's used, signed in as the Supabase user (so the webhook knows who paid). */
async function purchases(): Promise<typeof PurchasesType> {
  const userId = realAccountId();
  if (!API_KEY || !userId) throw new Error('Payments aren’t set up on this phone.');
  const Purchases: typeof PurchasesType = (await import('react-native-purchases')).default;
  if (configuredFor === null) {
    Purchases.configure({ apiKey: API_KEY, appUserID: userId });
  } else if (configuredFor !== userId) {
    await Purchases.logIn(userId);
  }
  configuredFor = userId;
  return Purchases;
}

/** The pass as the store sells it, with its local price (e.g. "€4.99"). Null if the store can't be reached. */
export async function loadPassProduct(kind: PassKind): Promise<PurchasesStoreProduct | null> {
  try {
    const Purchases = await purchases();
    const [product] = await Purchases.getProducts([PRODUCT_IDS[kind]], Purchases.PRODUCT_CATEGORY.NON_SUBSCRIPTION);
    return product ?? null;
  } catch {
    return null;
  }
}

export type BuyResult = 'active' | 'pending' | 'cancelled';

/**
 * Buys the pass through the store, then waits (up to about 20 seconds) for the server to record it.
 * 'pending': paid, but not recorded yet; it appears by itself the next time the app opens.
 * Throws with a readable message if the store refused the payment.
 */
export async function buyPass(kind: PassKind, product: PurchasesStoreProduct): Promise<BuyResult> {
  const Purchases = await purchases();
  try {
    await Purchases.purchaseStoreProduct(product);
  } catch (e) {
    const err = e as { userCancelled?: boolean | null; code?: string; message?: string };
    if (err.userCancelled || err.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
    throw new Error(err.message || 'The payment didn’t go through. You haven’t been charged.');
  }
  return waitForPass(kind);
}

/** Asks the database for the pass a few times, as the store's confirmation can take a moment to arrive. */
export async function waitForPass(kind: PassKind, tries = 10): Promise<'active' | 'pending'> {
  const wanted = kind === 'seeker' ? null : 'host_pass';
  for (let i = 0; i < tries; i++) {
    const kinds = await refreshMyPasses();
    if (wanted ? kinds.includes(wanted) : kinds.length > 0) return 'active';
    await new Promise((r) => setTimeout(r, 2000));
  }
  return 'pending';
}
