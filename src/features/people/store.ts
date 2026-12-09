import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { DEMO_INTERESTED_IN_YOU, demoProfiles } from '@/data/demoProfiles';
import { useAuth } from '@/features/auth/store';
import type { Profile } from '@/features/matching/types';
import { refreshMyPasses } from '@/features/profile/sync';
import { rowToProfile, type HostRow, type PhotoRow, type ProfileRow } from '@/features/profile/rows';
import { attachRoomies, type RoomieRow } from '@/features/roomies/links';
import { supabase } from '@/lib/supabase';

// Everyone the app can show you, and who has said Interested in you.
// With a real account these come from Supabase; otherwise (no backend, or a demo account) from the demo people.

type PeopleState = {
  people: Profile[];
  /** Ids of people who said Interested in you. Interested back makes a match. */
  incomingIds: string[];
  /** Roomie links you can see: everyone's accepted ones, and requests to or from you. */
  roomieRows: RoomieRow[];
  loading: boolean;
  error: string | null;
  /** People you blocked on this phone, kept out even before the server list reloads. */
  hiddenIds: string[];
  refresh: () => Promise<void>;
  /** Reloads only the roomie links: quick, so screens can call it each time they open. */
  refreshRoomies: () => Promise<void>;
  hide: (id: string) => void;
};

function realUserId(): string | null {
  const account = useAuth.getState().account;
  return supabase && account && !account.demo ? account.id : null;
}

function demoState() {
  return {
    people: demoProfiles(),
    incomingIds: [...DEMO_INTERESTED_IN_YOU],
    roomieRows: [] as RoomieRow[],
    loading: false,
    error: null,
  };
}

const without = (people: Profile[], hiddenIds: string[]) => people.filter((p) => !hiddenIds.includes(p.id));

export const usePeople = create<PeopleState>()((set, get) => ({
  ...demoState(),
  hiddenIds: [],
  hide: (id) => {
    const hiddenIds = [...get().hiddenIds, id];
    set({ hiddenIds, people: without(get().people, hiddenIds) });
  },
  refresh: async () => {
    const me = realUserId();
    if (!supabase || !me) {
      const demo = demoState();
      set({ ...demo, people: without(demo.people, get().hiddenIds) });
      return;
    }
    set({ loading: true, error: null });
    // Row level security already hides blocked people, unpaid or unverified rooms, and unapproved photos.
    const [profiles, hosts, photos, incoming, roomies] = await Promise.all([
      supabase.from('profiles').select('*').neq('id', me).order('last_active_at', { ascending: false }).limit(500),
      supabase.from('host_details').select('*').neq('profile_id', me),
      supabase.from('profile_photos').select('profile_id, blurhash, position').eq('approved', true),
      supabase.from('interests').select('from_id').eq('to_id', me).eq('status', 'interested'),
      supabase.from('roomies').select('*'),
    ]);
    const failed = profiles.error ?? hosts.error ?? photos.error ?? incoming.error;
    if (failed) {
      set({ loading: false, error: `People couldn’t be loaded (${failed.message}).` });
      return;
    }
    const hostById = new Map((hosts.data as HostRow[]).map((h) => [h.profile_id, h]));
    const now = new Date();
    const people = (profiles.data as ProfileRow[])
      .map((row) => rowToProfile(row, hostById.get(row.id) ?? null, photos.data as PhotoRow[], now))
      .filter((p): p is Profile => p !== null);
    // Roomies are an extra: if they can't load, people still show, just without the roomie tags.
    const roomieRows = (roomies.data ?? []) as RoomieRow[];
    set({
      people: without(attachRoomies(people, roomieRows), get().hiddenIds),
      roomieRows,
      incomingIds: (incoming.data ?? []).map((r) => r.from_id as string),
      loading: false,
    });
  },
  refreshRoomies: async () => {
    const me = realUserId();
    if (!supabase || !me) return;
    const { data, error } = await supabase.from('roomies').select('*');
    if (error || realUserId() !== me) return; // failed, or you switched accounts meanwhile
    const roomieRows = data as RoomieRow[];
    const untagged = get().people.map((p) => (p.roomie ? { ...p, roomie: undefined } : p));
    set({ roomieRows, people: attachRoomies(untagged, roomieRows) });
  },
}));

/** Someone the app has loaded, by id. */
export function findPerson(id: string | undefined): Profile | undefined {
  return id ? usePeople.getState().people.find((p) => p.id === id) : undefined;
}

/** Hook version of findPerson, so screens update when people load. */
export function usePerson(id: string | undefined): Profile | undefined {
  return usePeople((s) => (id ? s.people.find((p) => p.id === id) : undefined));
}

/** Reloads people whenever you sign in, sign out or switch accounts. */
export function usePeopleLoader() {
  const accountId = useAuth((s) => s.account?.id ?? null);
  useEffect(() => {
    usePeople.setState({ hiddenIds: [] });
    void usePeople.getState().refresh();
    void refreshMyPasses();
  }, [accountId]);
  // Coming back to the app picks up roomie requests sent while it was in the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void usePeople.getState().refreshRoomies();
    });
    return () => sub.remove();
  }, []);
}
