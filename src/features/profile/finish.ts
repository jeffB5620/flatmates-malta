import { router } from 'expo-router';
import { Alert } from 'react-native';

import { askForPush } from '@/features/notifications/push';
import { usePeople } from '@/features/people/store';

import { useDraft } from './draft';
import { loadMyProfile, saveMyProfile } from './sync';

/**
 * Last step of sign-up: saves the profile, then hosts pay before their room goes live and
 * everyone else sees their matches. Returns false (and says why) if saving failed.
 */
export async function finishOnboarding(): Promise<boolean> {
  try {
    await saveMyProfile();
  } catch (e) {
    Alert.alert('Not saved', e instanceof Error ? e.message : 'Try again.');
    return false;
  }
  const d = useDraft.getState();
  void usePeople.getState().refresh();
  // Now that the profile is saved, ask to send notifications (never on first launch).
  void askForPush();
  if (d.role === 'host' && !d.host.hasHostPass) {
    router.replace('/host-pass');
    return true;
  }
  d.set({ onboarded: true });
  router.replace('/matches');
  return true;
}

/** Where to go after signing in from the welcome screen: your saved profile, or sign-up if there isn't one. */
export async function afterSignIn() {
  let result: Awaited<ReturnType<typeof loadMyProfile>> = 'none';
  try {
    result = await loadMyProfile();
  } catch (e) {
    Alert.alert('Couldn’t load your profile', e instanceof Error ? e.message : 'Try again.');
  }
  void usePeople.getState().refresh();
  if (result !== 'none') void askForPush();
  router.dismissAll();
  if (result === 'needsHostPass') router.replace('/host-pass');
  else if (result === 'complete' || useDraft.getState().onboarded) router.replace('/matches');
  else router.replace('/onboarding/role');
}
