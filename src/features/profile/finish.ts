import { router } from 'expo-router';

import { useDraft } from './draft';

/** Last step of sign-up: hosts pay before their room goes live; everyone else sees their matches. */
export function finishOnboarding() {
  const d = useDraft.getState();
  if (d.role === 'host' && !d.host.hasHostPass) {
    router.replace('/host-pass');
    return;
  }
  d.set({ onboarded: true });
  router.replace('/matches');
}

/** Where to go after signing in from the welcome screen. */
export function afterSignIn() {
  // TODO(real data): load the profile from Supabase here. Until then, the profile on this
  // phone is all there is: show matches if it is filled in, otherwise start sign-up.
  router.dismissAll();
  router.replace(useDraft.getState().onboarded ? '/matches' : '/onboarding/role');
}
