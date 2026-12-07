import { useEffect } from 'react';
import { Alert } from 'react-native';

import { useAuth } from '@/features/auth/store';
import { usePeople } from '@/features/people/store';
import { supabase } from '@/lib/supabase';

import { isDemoId, type MeetUp, type Message, type PlaceCard, useChat } from './store';

// Real chats on Supabase: the `messages` table, the open_chat function and Realtime
// (supabase/migrations/20261209000000_chat.sql). Demo people keep using the phone-only chat in store.ts.

type MessageRow = {
  id: string;
  chat_id: string;
  sender_id: string | null;
  kind: string;
  body: string | null;
  payload: unknown;
  hidden: boolean;
  created_at: string;
};

type Outgoing = Omit<Message, 'id' | 'at' | 'from'>;

/** Chat id → the other person's profile id, and back. */
const otherByChat = new Map<string, string>();
const chatByOther = new Map<string, string>();

function myId(): string | null {
  const account = useAuth.getState().account;
  return supabase && account && !account.demo ? account.id : null;
}

/** True when a chat with this person goes through Supabase rather than staying on the phone. */
export function isRealChat(otherId: string): boolean {
  return myId() !== null && !isDemoId(otherId);
}

function rowToMessage(row: MessageRow, me: string): Message {
  const m: Message = { id: row.id, from: row.sender_id === me ? 'me' : 'them', at: row.created_at };
  if (row.kind === 'place') m.place = row.payload as PlaceCard;
  else if (row.kind === 'meetup') m.meetUp = row.payload as MeetUp;
  else m.text = row.body ?? '';
  if (row.hidden) m.hidden = true;
  return m;
}

function messageToRow(m: Outgoing): Pick<MessageRow, 'kind' | 'body' | 'payload'> {
  if (m.place) return { kind: 'place', body: null, payload: m.place };
  if (m.meetUp) return { kind: 'meetup', body: null, payload: m.meetUp };
  return { kind: 'text', body: m.text ?? '', payload: null };
}

function remember(chatId: string, otherId: string) {
  otherByChat.set(chatId, otherId);
  chatByOther.set(otherId, chatId);
}

/** Opens (or finds) the chat with someone you matched with. Throws with a readable message. */
export async function ensureChat(otherId: string): Promise<string> {
  const known = chatByOther.get(otherId);
  if (known) return known;
  const { data, error } = await supabase!.rpc('open_chat', { other: otherId });
  if (error) throw new Error(error.message);
  remember(data as string, otherId);
  return data as string;
}

/** Loads the chat with one person (used when you open it). */
export async function loadThread(otherId: string): Promise<void> {
  const me = myId();
  if (!me) return;
  const chatId = await ensureChat(otherId);
  const { data, error } = await supabase!
    .from('messages')
    .select('*')
    .eq('chat_id', chatId)
    .order('created_at')
    .limit(500);
  if (error) throw new Error(error.message);
  useChat.getState().replaceThread(
    otherId,
    (data as MessageRow[]).map((r) => rowToMessage(r, me)),
  );
}

/** Sends a message. Demo people get the phone-only chat; real people get it through Supabase. */
export async function sendMessage(otherId: string, m: Outgoing): Promise<void> {
  const me = myId();
  const chat = useChat.getState();
  if (!me || isDemoId(otherId)) {
    chat.send(otherId, m);
    return;
  }
  // Show it straight away, then swap in the saved copy.
  const tempId = `tmp-${Date.now().toString(36)}`;
  chat.upsertMessage(otherId, { ...m, id: tempId, from: 'me', at: new Date().toISOString(), pending: true });
  try {
    const chatId = await ensureChat(otherId);
    const { data, error } = await supabase!
      .from('messages')
      .insert({ chat_id: chatId, sender_id: me, ...messageToRow(m) })
      .select()
      .single<MessageRow>();
    if (error) throw error;
    useChat.getState().upsertMessage(otherId, rowToMessage(data, me), tempId);
  } catch (e) {
    useChat.getState().removeMessage(otherId, tempId);
    const err = e as { code?: string; message?: string };
    Alert.alert(
      'Message not sent',
      err.code === '42501'
        ? 'Sending needs an active pass, and the chat closes if either of you blocks the other.'
        : (err.message ?? 'Try again.'),
    );
  }
}

/** Keeps real chats up to date: loads them on sign-in and listens for new messages. */
export function useChatSync() {
  const accountId = useAuth((s) => (s.account && !s.account.demo ? s.account.id : null));

  useEffect(() => {
    if (!supabase || !accountId) return;
    const client = supabase;
    const me = accountId;
    let active = true;

    const loadAll = async () => {
      // Every member of every chat I'm in (row level security limits this to my chats).
      const members = await client.from('chat_members').select('chat_id, profile_id').neq('profile_id', me);
      if (!active || members.error) return;
      for (const row of members.data) remember(row.chat_id as string, row.profile_id as string);
      const chatIds = [...otherByChat.keys()];
      if (!chatIds.length) return;
      const messages = await client.from('messages').select('*').in('chat_id', chatIds).order('created_at').limit(2000);
      if (!active || messages.error) return;
      const byOther = new Map<string, Message[]>();
      for (const row of messages.data as MessageRow[]) {
        const other = otherByChat.get(row.chat_id);
        if (!other) continue;
        byOther.set(other, [...(byOther.get(other) ?? []), rowToMessage(row, me)]);
      }
      for (const [other, list] of byOther) useChat.getState().replaceThread(other, list);
    };

    void loadAll();

    const channel = client
      .channel(`messages-${me}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload) => {
        const row = payload.new as MessageRow;
        if (!otherByChat.has(row.chat_id)) await loadAll(); // a chat someone else just opened
        const other = otherByChat.get(row.chat_id);
        if (active && other) useChat.getState().upsertMessage(other, rowToMessage(row, me));
      })
      .subscribe();

    return () => {
      active = false;
      void client.removeChannel(channel);
      otherByChat.clear();
      chatByOther.clear();
    };
  }, [accountId]);
}

export const REPORT_REASONS = ['Asking for money', 'Scam or fake profile', 'Rude or harassing', 'Something else'];

/** Sends a report to the moderators. Demo people: nothing is sent. */
export async function reportPerson(otherId: string, reason: string, messageId?: string): Promise<void> {
  const me = myId();
  if (!me || isDemoId(otherId)) return;
  const { error } = await supabase!.from('reports').insert({
    reporter_id: me,
    reported_id: otherId,
    message_id: messageId && !messageId.startsWith('tmp-') ? messageId : null,
    reason,
  });
  if (error) throw new Error(`The report didn’t go through (${error.message}).`);
}

/** Blocks someone: you stop seeing each other and the chat closes. */
export async function blockPerson(otherId: string): Promise<void> {
  const me = myId();
  if (me && !isDemoId(otherId)) {
    const { error } = await supabase!.from('blocks').insert({ blocker_id: me, blocked_id: otherId });
    if (error && error.code !== '23505') throw new Error(`They weren’t blocked (${error.message}).`);
  }
  usePeople.getState().hide(otherId);
  useChat.getState().clearThread(otherId);
  void usePeople.getState().refresh();
}
