// Receives RevenueCat's purchase events and records 3-month passes in `passes`.
// The app can't write passes itself; this is the only way one is created (besides the
// testing script supabase/seed/give-test-pass.sql).
//
// Deploy with "Enforce JWT verification" OFF (RevenueCat doesn't sign in to Supabase).
// Instead RevenueCat sends a shared secret in the Authorization header: set the same value as
// the function secret REVENUECAT_WEBHOOK_AUTH and in RevenueCat → Integrations → Webhooks.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2';

import { actionFor, sameSecret } from './event.ts';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Use POST' });

  const secret = Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '';
  if (!secret) return json(500, { error: 'REVENUECAT_WEBHOOK_AUTH is not set' });
  if (!sameSecret(req.headers.get('Authorization'), secret)) return json(401, { error: 'Wrong secret' });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Not JSON' });
  }

  const action = actionFor(body);
  if (action.do === 'ignore') return json(200, { ignored: action.why });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  if (action.do === 'record') {
    const { data, error } = await admin.rpc('record_store_pass', {
      p_profile: action.profileId,
      p_kind: action.kind,
      p_transaction: action.transactionId,
      p_purchased_at: action.purchasedAt,
    });
    // An error makes RevenueCat try again later (up to 5 times), e.g. if the profile isn't saved yet.
    if (error) return json(500, { error: error.message });
    return json(200, { recorded: data?.id ?? null, ends_at: data?.ends_at ?? null });
  }

  const { data, error } = await admin.rpc('end_store_pass', { p_transaction: action.transactionId });
  if (error) return json(500, { error: error.message });
  return json(200, { ended: data });
});
