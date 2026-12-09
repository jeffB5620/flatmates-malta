// The parts of send-push that talk Expo's language, kept apart so they can be tested without a server.
// Expo push API: https://docs.expo.dev/push-notifications/sending-notifications/

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/** A row of push_outbox, as the database stores it. */
export type OutboxRow = {
  id: string;
  recipient_id: string;
  kind: 'message' | 'like' | 'match';
  title: string;
  body: string;
  path: string;
};

export type ExpoMessage = {
  to: string;
  title: string;
  body: string;
  data: { path: string; kind: string };
  sound: 'default';
  priority: 'high';
  channelId: 'default';
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The outbox id from the request body, or null if it isn't one. */
export function outboxIdOf(body: unknown): string | null {
  const id = (body as { id?: unknown } | null)?.id;
  return typeof id === 'string' && UUID.test(id) ? id : null;
}

/** One message for each phone. The text was written by the database and never holds a chat message. */
export function messagesFor(row: OutboxRow, tokens: string[]): ExpoMessage[] {
  return tokens.map((to) => ({
    to,
    title: row.title,
    body: row.body,
    data: { path: row.path, kind: row.kind },
    sound: 'default',
    priority: 'high',
    channelId: 'default',
  }));
}

type Ticket = { status?: string; details?: { error?: string } };

/**
 * The phones Expo says no longer exist (the app was deleted, or notifications were reset).
 * Expo answers with one ticket per message, in the same order.
 */
export function goneTokens(sent: ExpoMessage[], response: unknown): string[] {
  const tickets = (response as { data?: unknown } | null)?.data;
  if (!Array.isArray(tickets)) return [];
  return sent
    .filter((_, i) => {
      const t = tickets[i] as Ticket | undefined;
      return t?.status === 'error' && t.details?.error === 'DeviceNotRegistered';
    })
    .map((m) => m.to);
}
