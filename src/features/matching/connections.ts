import { router } from 'expo-router';
import { Alert } from 'react-native';

import { DEMO_INTERESTED_IN_YOU } from '@/data/demoProfiles';
import { FREE_INTERESTED_LIMIT, useDraft } from '@/features/profile/draft';

/**
 * none: you haven't said Interested. waiting: you have, they haven't (yet).
 * locked: it's a match but you have no pass, so they stay blurred.
 * connected: it's a match and you have the pass: photos, full profile and chat open.
 */
export type ConnectionState = 'none' | 'waiting' | 'locked' | 'connected';

// Two people are connected once both said Interested. Until then photos stay blurred,
// the flat stays hidden and there is no chat. Demo version of the `connections` view.
export function useConnectionState(profileId: string): ConnectionState {
  const mine = useDraft((s) => s.interestedIds.includes(profileId));
  const hasPass = useDraft((s) => s.hasPass);
  if (!mine) return 'none';
  if (!DEMO_INTERESTED_IN_YOU.includes(profileId)) return 'waiting';
  return hasPass ? 'connected' : 'locked';
}

/** Ids of people you are matched with: `open` ones you can chat to, `locked` ones waiting on the pass. */
export function useMatchedIds(): { open: string[]; locked: string[] } {
  const interestedIds = useDraft((s) => s.interestedIds);
  const hasPass = useDraft((s) => s.hasPass);
  const matched = interestedIds.filter((id) => DEMO_INTERESTED_IN_YOU.includes(id));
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
    if (DEMO_INTERESTED_IN_YOU.includes(profileId)) onMatch?.(profileId);
  };
}
