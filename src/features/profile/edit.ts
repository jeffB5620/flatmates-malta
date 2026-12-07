import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { usePeople } from '@/features/people/store';

import { useDraft, type Draft } from './draft';
import { saveMyProfile } from './sync';

// Editing your profile after sign-up reuses the sign-up screens, opened with `?edit=1`.
// Changes go into the draft as you type (so matches preview them), and are only kept if you tap Save:
// leaving the screen any other way puts back what was there before.

const PROFILE_FIELDS = [
  'firstName',
  'birthDate',
  'gender',
  'occupation',
  'nationality',
  'bio',
  'interests',
  'requirements',
  'host',
  'answers',
] as const satisfies readonly (keyof Draft)[];

type ProfileFields = Pick<Draft, (typeof PROFILE_FIELDS)[number]>;

function snapshot(d: Draft): ProfileFields {
  return Object.fromEntries(PROFILE_FIELDS.map((k) => [k, d[k]])) as ProfileFields;
}

/** The link that opens a sign-up screen for editing. */
export const editHref = (screen: 'about' | 'needs' | 'host' | 'living' | 'lifestyle') =>
  `/onboarding/${screen}?edit=1` as const;

export function useEditMode() {
  const editing = useLocalSearchParams<{ edit?: string }>().edit === '1';
  const [saving, setSaving] = useState(false);
  const saved = useRef(false);

  useEffect(() => {
    if (!editing) return;
    const before = snapshot(useDraft.getState());
    return () => {
      if (saved.current) return;
      // Keep a host pass bought meanwhile; put everything else back.
      const { host } = useDraft.getState();
      useDraft.getState().set({ ...before, host: { ...before.host, hasHostPass: host.hasHostPass } });
    };
  }, [editing]);

  const save = async () => {
    setSaving(true);
    try {
      await saveMyProfile();
    } catch (e) {
      Alert.alert('Not saved', e instanceof Error ? e.message : 'Try again.');
      setSaving(false);
      return;
    }
    saved.current = true;
    void usePeople.getState().refresh();
    router.back();
  };

  return { editing, saving, save };
}
