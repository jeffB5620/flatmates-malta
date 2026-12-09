import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { demoProfiles } from '@/data/demoProfiles';
import type { Area } from '@/features/matching/types';

// Messages between two connected people, keyed by the other person's profile id.
// Demo people's chats live only on the phone. Real chats are loaded from the `messages` table and kept
// up to date by Supabase Realtime (see remote.ts); this store is the phone's copy of them.

/** A photo of the flat: where the file is, and its blurred preview. */
export type FlatPhoto = { path: string; blurhash: string };

export type PlaceCard = {
  area: Area;
  rent: number;
  billsIncluded: boolean;
  bedrooms: number;
  /** Blurred previews only (demo people). */
  photoHashes: string[];
  /** Real photos of the flat, opened with a short-lived link by whoever is in the chat. */
  photos?: FlatPhoto[];
  notes: string;
  /** Set when the host is showing their own flat (not an advert found elsewhere). */
  ownFlat: boolean;
};

export type MeetUp = { when: string; place: string };

export type Message = {
  id: string;
  from: 'me' | 'them';
  /** Who sent it, for real chats. Group chats use it to show the sender's name. */
  senderId?: string;
  at: string; // ISO
  text?: string;
  place?: PlaceCard;
  meetUp?: MeetUp;
  /** Your own message that the safety check stopped: the other person never sees it. */
  hidden?: boolean;
  /** Still being sent. */
  pending?: boolean;
};

/** Demo people have made-up opening messages; real people start with an empty chat. */
export const isDemoId = (profileId: string) => profileId.startsWith('demo-');

type State = {
  threads: Record<string, Message[]>;
  /** ISO time each thread was last opened, for the unread count. */
  readAt: Record<string, string>;
};

type Actions = {
  send: (threadId: string, m: Omit<Message, 'id' | 'at' | 'from'>) => void;
  receive: (threadId: string, m: Omit<Message, 'id' | 'at' | 'from'>) => void;
  /** Real chats: put in the messages loaded from the server. */
  replaceThread: (threadId: string, messages: Message[]) => void;
  /** Real chats: add a message, or update one with the same id. Keeps the thread in time order. */
  upsertMessage: (threadId: string, m: Message, replacesId?: string) => void;
  removeMessage: (threadId: string, id: string) => void;
  clearThread: (threadId: string) => void;
  markRead: (threadId: string) => void;
  reset: () => void;
};

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function minsAgo(m: number): string {
  return new Date(Date.now() - m * 60_000).toISOString();
}

/** What the demo people have already said when you first open a chat with them. */
export function demoOpening(profileId: string): Message[] {
  const p = demoProfiles().find((x) => x.id === profileId);
  if (!p) return [];
  const h = p.host;
  if (h) {
    return [
      { id: `${profileId}-1`, from: 'them', at: minsAgo(95), text: `Hi! Glad we matched. I’m ${p.firstName}.` },
      {
        id: `${profileId}-2`,
        from: 'them',
        at: minsAgo(94),
        text: 'Here’s the flat so you can see what you’d be moving into:',
      },
      {
        id: `${profileId}-3`,
        from: 'them',
        at: minsAgo(94),
        place: {
          area: h.area,
          rent: h.rentPerRoom,
          billsIncluded: h.billsIncluded,
          bedrooms: h.roomsFree + 1,
          photoHashes: h.roomPhotoHashes ?? [],
          notes: 'Your room has a double bed, a desk and a big window. Shared kitchen and balcony.',
          ownFlat: true,
        },
      },
      {
        id: `${profileId}-4`,
        from: 'them',
        at: minsAgo(60),
        text: 'Happy to meet for a coffee first if you like, then show you round.',
      },
    ];
  }
  return [
    {
      id: `${profileId}-1`,
      from: 'them',
      at: minsAgo(40),
      text: `Hi, I’m ${p.firstName}! Our answers look really close. Is the room still free?`,
    },
    {
      id: `${profileId}-2`,
      from: 'them',
      at: minsAgo(39),
      text: 'I’d love to see some photos of the flat if you’re happy to share them here.',
    },
  ];
}

const DEMO_REPLIES = [
  'Sounds good to me!',
  'Great, that works. See you then.',
  'Thanks! Let me check my diary and come back to you today.',
];

export const useChat = create<State & Actions>()(
  persist(
    (set, get) => ({
      threads: {},
      readAt: {},
      send: (threadId, m) => {
        const current = get().threads[threadId] ?? demoOpening(threadId);
        const mine: Message = { ...m, id: newId(), at: new Date().toISOString(), from: 'me' };
        set({ threads: { ...get().threads, [threadId]: [...current, mine] } });
        // Demo only: the other person answers a moment later.
        const replies = current.filter((x) => x.from === 'me').length;
        setTimeout(() => get().receive(threadId, { text: DEMO_REPLIES[replies % DEMO_REPLIES.length] }), 1600);
      },
      receive: (threadId, m) => {
        const current = get().threads[threadId] ?? demoOpening(threadId);
        const theirs: Message = { ...m, id: newId(), at: new Date().toISOString(), from: 'them' };
        set({ threads: { ...get().threads, [threadId]: [...current, theirs] } });
      },
      replaceThread: (threadId, messages) => set({ threads: { ...get().threads, [threadId]: messages } }),
      upsertMessage: (threadId, m, replacesId) => {
        const current = (get().threads[threadId] ?? []).filter((x) => x.id !== m.id && x.id !== replacesId);
        const next = [...current, m].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
        set({ threads: { ...get().threads, [threadId]: next } });
      },
      removeMessage: (threadId, id) =>
        set({ threads: { ...get().threads, [threadId]: (get().threads[threadId] ?? []).filter((x) => x.id !== id) } }),
      clearThread: (threadId) => {
        const { [threadId]: _gone, ...rest } = get().threads;
        set({ threads: rest });
      },
      markRead: (threadId) => set({ readAt: { ...get().readAt, [threadId]: new Date().toISOString() } }),
      reset: () => set({ threads: {}, readAt: {} }),
    }),
    { name: 'chat', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Messages in a thread. Demo people start with their made-up opening; real chats start empty. */
export function threadOf(threads: Record<string, Message[]>, threadId: string): Message[] {
  return threads[threadId] ?? (isDemoId(threadId) ? demoOpening(threadId) : EMPTY);
}
const EMPTY: Message[] = [];

export function useThread(threadId: string): Message[] {
  const saved = useChat((s) => s.threads[threadId]);
  return saved ?? (isDemoId(threadId) ? demoOpening(threadId) : EMPTY);
}

export function unreadCount(messages: Message[], readAt: string | undefined): number {
  return messages.filter((m) => m.from === 'them' && (!readAt || m.at > readAt)).length;
}
