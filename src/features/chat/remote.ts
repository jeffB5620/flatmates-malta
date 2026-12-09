import { useEffect } from 'react';
import { Alert } from 'react-native';
import { create } from 'zustand';

import { useAuth } from '@/features/auth/store';
import { usePeople } from '@/features/people/store';
import { supabase } from '@/lib/supabase';

import { type Group, groupThreadId, type MemberRow, sortChats } from './groups';
import { isDemoId, type MeetUp, type Message, type PlaceCard, useChat } from './store';

// Real chats on Supabase: the `messages` table, the open_chat function and Realtime
// (supabase/migrations/20261209000000_chat.sql), and roomie group chats (20261213000000_roomie_groups.sql).
// Demo people keep using the phone-only chat in store.ts.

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

/** Chat id → where its messages go in the chat store: the other person's id, or groupThreadId for a group. */
const threadByChat = new Map<string, string>();
/** The other person's id → your one-to-one chat with them. */
const chatByOther = new Map<string, string>();

/** Your roomie group chats, including ones you're invited to. */
export const useGroups = create<{ groups: Group[] }>()(() => ({ groups: [] }));

/** Reloads every chat and group (set while you're signed in). */
let reloadChats: (() => Promise<void>) | null = null;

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
  if (row.sender_id) m.senderId = row.sender_id;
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
  threadByChat.set(chatId, otherId);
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
  if (!myId()) return;
  await loadMessages(await ensureChat(otherId), otherId);
}

/** Loads a group chat's messages (used when you open it). */
export async function loadGroupThread(chatId: string): Promise<void> {
  if (!myId()) return;
  threadByChat.set(chatId, groupThreadId(chatId));
  await loadMessages(chatId, groupThreadId(chatId));
}

async function loadMessages(chatId: string, threadId: string): Promise<void> {
  const me = myId();
  if (!me) return;
  const { data, error } = await supabase!
    .from('messages')
    .select('*')
    .eq('chat_id', chatId)
    .order('created_at')
    .limit(500);
  if (error) throw new Error(error.message);
  useChat.getState().replaceThread(
    threadId,
    (data as MessageRow[]).map((r) => rowToMessage(r, me)),
  );
}

/** Sends a message. Demo people get the phone-only chat; real people get it through Supabase. */
export async function sendMessage(otherId: string, m: Outgoing): Promise<void> {
  const me = myId();
  if (!me || isDemoId(otherId)) {
    useChat.getState().send(otherId, m);
    return;
  }
  await sendTo(me, otherId, () => ensureChat(otherId), m, 'the chat closes if either of you blocks the other');
}

/** Sends a message to a group chat you're in. */
export async function sendGroupMessage(chatId: string, m: Outgoing): Promise<void> {
  const me = myId();
  if (!me) return;
  await sendTo(me, groupThreadId(chatId), async () => chatId, m, 'you can’t send while someone in it has blocked you');
}

async function sendTo(me: string, threadId: string, chatOf: () => Promise<string>, m: Outgoing, blockNote: string) {
  // Show it straight away, then swap in the saved copy.
  const tempId = `tmp-${Date.now().toString(36)}`;
  useChat
    .getState()
    .upsertMessage(threadId, { ...m, id: tempId, from: 'me', at: new Date().toISOString(), pending: true });
  try {
    const chatId = await chatOf();
    const { data, error } = await supabase!
      .from('messages')
      .insert({ chat_id: chatId, sender_id: me, ...messageToRow(m) })
      .select()
      .single<MessageRow>();
    if (error) throw error;
    useChat.getState().upsertMessage(threadId, rowToMessage(data, me), tempId);
  } catch (e) {
    useChat.getState().removeMessage(threadId, tempId);
    const err = e as { code?: string; message?: string };
    Alert.alert(
      'Message not sent',
      err.code === '42501' ? `Sending needs an active pass, and ${blockNote}.` : (err.message ?? 'Try again.'),
    );
  }
}

/** Starts a group chat with your roomie and `thirdId`, or finds the one you have. Returns the chat id. */
export async function startRoomieGroup(thirdId: string): Promise<string> {
  const { data, error } = await supabase!.rpc('start_roomie_group', { third: thirdId });
  if (error) throw new Error(error.message);
  await reloadChats?.();
  return data as string;
}

/** Join a group chat you were invited to, or say no. */
export async function respondToGroupInvite(chatId: string, accept: boolean): Promise<void> {
  const { error } = await supabase!.rpc('respond_group_invite', { chat: chatId, accept });
  await reloadChats?.();
  if (error) throw new Error(error.message);
}

/** Leave a group chat for good. */
export async function leaveGroup(chatId: string): Promise<void> {
  const { error } = await supabase!.rpc('leave_group', { chat: chatId });
  if (error) throw new Error(error.message);
  useChat.getState().clearThread(groupThreadId(chatId));
  await reloadChats?.();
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
      const members = await client
        .from('chat_members')
        .select('chat_id, profile_id, accepted_at, left_at, chats(is_group, created_by)');
      if (!active || members.error) return;
      const { direct, groups } = sortChats(members.data as unknown as MemberRow[], me);
      for (const [chatId, other] of direct) remember(chatId, other);
      // Groups you left or were taken out of disappear.
      const kept = new Set(groups.map((g) => g.chatId));
      for (const old of useGroups.getState().groups) {
        if (!kept.has(old.chatId)) {
          threadByChat.delete(old.chatId);
          useChat.getState().clearThread(groupThreadId(old.chatId));
        }
      }
      for (const g of groups) if (!g.invited) threadByChat.set(g.chatId, groupThreadId(g.chatId));
      useGroups.setState({ groups });
      const chatIds = [...threadByChat.keys()];
      if (!chatIds.length) return;
      const messages = await client.from('messages').select('*').in('chat_id', chatIds).order('created_at').limit(2000);
      if (!active || messages.error) return;
      const byThread = new Map<string, Message[]>();
      for (const row of messages.data as MessageRow[]) {
        const thread = threadByChat.get(row.chat_id);
        if (!thread) continue;
        byThread.set(thread, [...(byThread.get(thread) ?? []), rowToMessage(row, me)]);
      }
      for (const [thread, list] of byThread) useChat.getState().replaceThread(thread, list);
    };

    reloadChats = loadAll;
    void loadAll();

    const channel = client
      .channel(`messages-${me}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload) => {
        const row = payload.new as MessageRow;
        if (!threadByChat.has(row.chat_id)) await loadAll(); // a chat someone else just opened
        const thread = threadByChat.get(row.chat_id);
        if (active && thread) useChat.getState().upsertMessage(thread, rowToMessage(row, me));
      })
      // Group invites, and people joining or leaving a group.
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_members' }, () => void loadAll())
      .subscribe();

    return () => {
      active = false;
      reloadChats = null;
      void client.removeChannel(channel);
      threadByChat.clear();
      chatByOther.clear();
      useGroups.setState({ groups: [] });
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
  // Blocking also takes you out of any group chat you share with them.
  void reloadChats?.();
}
