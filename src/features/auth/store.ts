import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { supabase } from '@/lib/supabase';

export type Provider = 'email' | 'apple' | 'google';

export type Account = {
  id: string;
  email: string | null;
  provider: Provider;
  /** True while the app has no backend: the account exists on this phone only. */
  demo: boolean;
};

type AuthState = {
  account: Account | null;
  setAccount: (account: Account | null) => void;
};

// Who is signed in. With a backend, Supabase keeps the real session (in AsyncStorage) and
// useAuthListener copies it in here; without one, a demo account lives here on its own.
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      account: null,
      setAccount: (account) => set({ account }),
    }),
    { name: 'auth', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

function providerOf(appMetadata: Record<string, unknown>): Provider {
  const p = appMetadata.provider;
  return p === 'apple' || p === 'google' ? p : 'email';
}

/** Keeps useAuth in step with the Supabase session. Mount once, in the root layout. */
export function useAuthListener() {
  useEffect(() => {
    if (!supabase) return;
    const apply = (user: { id: string; email?: string; app_metadata: Record<string, unknown> } | null) =>
      useAuth
        .getState()
        .setAccount(
          user
            ? { id: user.id, email: user.email ?? null, provider: providerOf(user.app_metadata), demo: false }
            : null,
        );
    supabase.auth.getSession().then(({ data }) => apply(data.session?.user ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => apply(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
}
