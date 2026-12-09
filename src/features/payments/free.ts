import { useAuth } from '@/features/auth/store';
import { refreshMyPasses } from '@/features/profile/sync';
import { supabase } from '@/lib/supabase';

// Passes that don't go through the store (supabase/migrations/20261216000000_free_and_company_passes.sql):
// a free founding pass for the first 30 seekers and 30 hosts, and company codes for employees.
// The database decides and records the pass; the app only asks and then reloads your passes.

export type FoundingPlaces = { seeker: number; host: number };

function signedIn(): boolean {
  const account = useAuth.getState().account;
  return !!supabase && !!account && !account.demo;
}

/** Free founding places left, or null if that can't be checked (no connection, demo account). */
export async function foundingPlacesLeft(): Promise<FoundingPlaces | null> {
  if (!signedIn()) return null;
  const { data, error } = await supabase!.rpc('founding_places_left');
  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) return null;
  return { seeker: Number(row.seeker) || 0, host: Number(row.host) || 0 };
}

/** Claims your free founding pass. Throws with a readable message if it can't. */
export async function claimFoundingPass(): Promise<void> {
  if (!signedIn()) throw new Error('Sign in with a real account first.');
  const { error } = await supabase!.rpc('claim_founding_pass');
  if (error) throw new Error(error.message);
  await refreshMyPasses();
}

/** Uses a company code. Returns the company's name. Throws with a readable message if it can't. */
export async function redeemCompanyCode(code: string): Promise<string> {
  if (!signedIn()) throw new Error('Sign in with a real account first.');
  const { data, error } = await supabase!.rpc('redeem_company_code', { p_code: code.trim() });
  if (error) throw new Error(error.message);
  await refreshMyPasses();
  const row = Array.isArray(data) ? data[0] : data;
  return (row?.company as string | undefined) ?? 'your company';
}
