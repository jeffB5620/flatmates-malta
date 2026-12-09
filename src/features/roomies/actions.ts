import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import { useAuth } from '@/features/auth/store';
import type { RoomieFlat, RoomiePlan } from '@/features/matching/types';
import { usePeople } from '@/features/people/store';
import { supabase } from '@/lib/supabase';

import { myRoomies, type MyRoomies } from './links';

// Linking two seekers as roomies. Every change goes through a database function that checks the rules
// (both seekers, matched, not blocked, one roomie each), then the people list reloads.

/** Your roomie, and requests sent to you or by you. Updates when people reload. */
export function useMyRoomies(): MyRoomies {
  const me = useAuth((s) => s.account?.id ?? '');
  const rows = usePeople((s) => s.roomieRows);
  const people = usePeople((s) => s.people);
  return myRoomies(rows, me, (id) => people.find((p) => p.id === id)?.firstName);
}

/**
 * Reloads roomie links each time the screen opens, so a request someone just sent shows up
 * without signing out and in again.
 */
export function useRefreshRoomiesOnFocus() {
  useFocusEffect(
    useCallback(() => {
      void usePeople.getState().refreshRoomies();
    }, []),
  );
}

async function call(fn: string, args: Record<string, unknown>, failTitle: string): Promise<boolean> {
  const account = useAuth.getState().account;
  if (!supabase || !account || account.demo) {
    Alert.alert('Roomies need an account', 'Sign in with a real account to link up with a roomie.');
    return false;
  }
  const { error } = await supabase.rpc(fn, args);
  await usePeople.getState().refresh();
  if (error) {
    Alert.alert(failTitle, error.message);
    return false;
  }
  return true;
}

export const requestRoomie = (otherId: string) => call('request_roomie', { other: otherId }, 'Request not sent');

export const respondToRoomie = (linkId: string, accept: boolean) =>
  call('respond_roomie', { link: linkId, accept }, accept ? 'Couldn’t accept' : 'Couldn’t decline');

export const removeRoomie = (linkId: string) => call('remove_roomie', { link: linkId }, 'Couldn’t remove');

export const setRoomiePlan = (plan: RoomiePlan, flat?: RoomieFlat) =>
  call(
    'set_roomie_plan',
    plan === 'have_flat' && flat
      ? {
          new_plan: plan,
          area: flat.area,
          rent: flat.rent,
          bills_included: flat.billsIncluded,
          available_from: flat.availableFrom,
          notes: flat.notes ?? null,
          bedrooms: flat.bedrooms ?? null,
        }
      : { new_plan: plan },
    'Not saved',
  );
