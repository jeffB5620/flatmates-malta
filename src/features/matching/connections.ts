import { router } from 'expo-router';
import { Alert } from 'react-native';

import { useAuth } from '@/features/auth/store';
import { usePeople } from '@/features/people/store';
import { FREE_INTERESTED_LIMIT, useDraft } from '@/features/profile/draft';
import { supabase } from '@/lib/supabase';

/**
 * none: you haven't said Interested. waiting: you have, they haven't (yet).
 * locked: it's a match but you have no pass, so they stay blurred.
 * connected: it's a match and you have the pass: photos, full profile and chat open.
 */
export type ConnectionState = 'none' | 'waiting' | 'locked' | 'connected';

// Two people are connected once both said Interested. Until then photos stay blurred,
// the flat stays hidden and there is no chat. Mirrors the `connections` view in the database.
export function useConnectionState(profileId: string): ConnectionState {
  const mine = useDraft((s) => s.interestedIds.includes(profileId));
  const hasPass = useDraft((s) => s.hasPass);
  const theirs = usePeople((s) => s.incomingIds.includes(profileId));
  if (!mine) return 'none';
  if (!theirs) return 'waiting';
  return hasPass ? 'connected' : 'locked';
}

/** Ids of people you are matched with: `open` ones you can chat to, `locked` ones waiting on the pass. */
export function useMatchedIds(): { open: string[]; locked: string[] } {
  const interestedIds = useDraft((s) => s.interestedIds);
  const hasPass = useDraft((s) => s.hasPass);
  const incomingIds = usePeople((s) => s.incomingIds);
  const matched = interestedIds.filter((id) => incomingIds.includes(id));
  return hasPass ? { open: matched, locked: [] } : { open: [], locked: matched };
}

/**
 * Returns a function that marks someone as Interested, enforcing the free limit,
 * and calls `onMatch` when that makes a match (whether or not the pass is held yet).
 */
export function useShowInterest(onMatch?: (profileId: string) => void) {
  const interestedIds = useDraft((s) => s.interestedIds);
  const hasPass = useDraft((s) => s.hasPass);
  const markInterested = useDraft((s) => s.markInterested);
  return (profileId: string) => {
    if (!hasPass && !interestedIds.includes(profileId) && interestedIds.length >= FREE_INTERESTED_LIMIT) {
      Alert.alert('Get the 3-month pass', `Free accounts can show interest in ${FREE_INTERESTED_LIMIT} people.`, [
        { text: 'Not now', style: 'cancel' },
        { text: 'See the pass', onPress: () => router.push('/pass') },
      ]);
      return;
    }
    markInterested(profileId);
    void saveInterest(profileId);
    if (usePeople.getState().incomingIds.includes(profileId)) onMatch?.(profileId);
  };
}

/** Records the Interested on the server, so the other person sees it. Undone on the phone if it fails. */
async function saveInterest(profileId: string) {
  const account = useAuth.getState().account;
  if (!supabase || !account || account.demo) return;
  // Insert, or switch an earlier answer to Interested. (Not upsert: that rewrites the ids, which is refused.)
  let { error } = await supabase
    .from('interests')
    .insert({ from_id: account.id, to_id: profileId, status: 'interested' });
  if (error?.code === '23505') {
    ({ error } = await supabase
      .from('interests')
      .update({ status: 'interested' })
      .eq('from_id', account.id)
      .eq('to_id', profileId));
  }
  if (error) {
    useDraft.getState().set({ interestedIds: useDraft.getState().interestedIds.filter((id) => id !== profileId) });
    Alert.alert('Not sent', `Your Interested didn’t go through (${error.message}). Try again.`);
  }
}
