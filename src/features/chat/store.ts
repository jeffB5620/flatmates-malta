import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { demoProfiles } from '@/data/demoProfiles';
import type { Area } from '@/features/matching/types';

// Messages between two connected people, saved on the phone for the demo.
// With the backend this becomes the `messages` table plus Supabase Realtime.

export type PlaceCard = {
  area: Area;
  rent: number;
  billsIncluded: boolean;
  bedrooms: number;
  photoHashes: string[];
  notes: string;
  /** Set when the host is showing their own flat (not an advert found elsewhere). */
  ownFlat: boolean;
};

export type MeetUp = { when: string; place: string };

export type Message = {
  id: string;
  from: 'me' | 'them';
  at: string; // ISO
  text?: string;
  place?: PlaceCard;
  meetUp?: MeetUp;
};

type State = {
  threads: Record<string, Message[]>;
  /** ISO time each thread was last opened, for the unread count. */
  readAt: Record<string, string>;
};

type Actions = {
  send: (threadId: string, m: Omit<Message, 'id' | 'at' | 'from'>) => void;
  receive: (threadId: string, m: Omit<Message, 'id' | 'at' | 'from'>) => void;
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
      markRead: (threadId) => set({ readAt: { ...get().readAt, [threadId]: new Date().toISOString() } }),
      reset: () => set({ threads: {}, readAt: {} }),
    }),
    { name: 'chat', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** Messages in a thread, falling back to the demo opening before anything is sent. */
export function useThread(threadId: string): Message[] {
  const saved = useChat((s) => s.threads[threadId]);
  return saved ?? demoOpening(threadId);
}

export function unreadCount(messages: Message[], readAt: string | undefined): number {
  return messages.filter((m) => m.from === 'them' && (!readAt || m.at > readAt)).length;
}
