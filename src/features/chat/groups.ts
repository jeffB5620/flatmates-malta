// Roomie group chats: two roomies and a third person (supabase/migrations/20261213000000_roomie_groups.sql).
// No network here, so it can be tested. remote.ts loads the rows and keeps this up to date.

export type GroupMember = {
  id: string;
  /** False while they're invited and haven't said yes yet. */
  joined: boolean;
};

export type Group = {
  chatId: string;
  /** Who started it: one of the two roomies. */
  startedBy: string | null;
  /** Everyone else in the group who hasn't left. */
  others: GroupMember[];
  /** You were invited and haven't answered yet. */
  invited: boolean;
};

/** A chat_members row with its chat, as loaded by the app. */
export type MemberRow = {
  chat_id: string;
  profile_id: string;
  accepted_at: string | null;
  left_at: string | null;
  chats: { is_group: boolean; created_by: string | null } | null;
};

/** Group chats are kept in the chat store under this id, so they never clash with a person's id. */
export const groupThreadId = (chatId: string) => `group:${chatId}`;

/** Splits your chat memberships into one-to-one chats (chat → the other person) and groups you're still in. */
export function sortChats(rows: MemberRow[], me: string): { direct: Map<string, string>; groups: Group[] } {
  const direct = new Map<string, string>();
  const byChat = new Map<string, MemberRow[]>();
  for (const row of rows) {
    if (!row.chats?.is_group) {
      if (row.profile_id !== me) direct.set(row.chat_id, row.profile_id);
      continue;
    }
    byChat.set(row.chat_id, [...(byChat.get(row.chat_id) ?? []), row]);
  }
  const groups: Group[] = [];
  for (const [chatId, members] of byChat) {
    const mine = members.find((m) => m.profile_id === me);
    if (!mine || mine.left_at) continue;
    groups.push({
      chatId,
      startedBy: members[0].chats?.created_by ?? null,
      others: members
        .filter((m) => m.profile_id !== me && !m.left_at)
        .map((m) => ({ id: m.profile_id, joined: m.accepted_at !== null })),
      invited: mine.accepted_at === null,
    });
  }
  return { direct, groups };
}

/** "Ben", "Ben and Sam", "Ben, Sam and Ana": the people you're talking to. */
export function namesLabel(names: string[]): string {
  if (names.length <= 1) return names[0] ?? 'Just you';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
