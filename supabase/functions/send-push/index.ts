// Sends one waiting notification from push_outbox through Expo's push service.
//
// The database calls this (with pg_net) right after it queues a notification: a new chat message,
// someone saying Interested, or a match. See supabase/migrations/20261214000000_push.sql.
//
// Deploy with JWT checks OFF: the database doesn't sign in. No secret is needed either, because
// the request carries only an outbox id. The function claims that row (once) and sends what the
// database wrote, so calling it yourself can only deliver a notification that was already waiting.
//
//   npx supabase functions deploy send-push --no-verify-jwt --project-ref kohrxadgwrgdwtzfpcxo
//
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase. The service-role key stays
// in Supabase: it is never in the app, in .env or in this repository.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { EXPO_PUSH_URL, goneTokens, messagesFor, type OutboxRow, outboxIdOf } from './expo.ts';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Use POST' });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Not JSON' });
  }
  const id = outboxIdOf(body);
  if (!id) return json(400, { error: 'No outbox id' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  // Claim the row: only the first call for an id gets it, so nothing is sent twice.
  const { data: row, error: claimError } = await admin
    .from('push_outbox')
    .update({ sent_at: new Date().toISOString() })
    .eq('id', id)
    .is('sent_at', null)
    .select('id, recipient_id, kind, title, body, path')
    .maybeSingle<OutboxRow>();
  if (claimError) return json(500, { error: claimError.message });
  if (!row) return json(200, { skipped: 'already sent or not found' });

  const { data: tokens, error: tokenError } = await admin
    .from('push_tokens')
    .select('token')
    .eq('profile_id', row.recipient_id);
  if (tokenError) return json(500, { error: tokenError.message });
  if (!tokens?.length) return json(200, { skipped: 'no phones' });

  const messages = messagesFor(
    row,
    tokens.map((t) => t.token as string),
  );
  const response = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  const answer: unknown = await response.json().catch(() => null);
  if (!response.ok) return json(502, { error: 'Expo push service', status: response.status, answer });

  const gone = goneTokens(messages, answer);
  if (gone.length) await admin.from('push_tokens').delete().in('token', gone);

  return json(200, { sent: messages.length - gone.length, forgotten: gone.length });
});
