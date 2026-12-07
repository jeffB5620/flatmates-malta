// Deletes the signed-in person's account: their photo files, then their auth user.
// Every table references auth.users with "on delete cascade" (through profiles), so the
// profile, photos rows, interests, chats membership, passes and so on go with it.
// Messages they sent stay in the other person's chat with the sender removed (on delete set null).
//
// Deploy: supabase functions deploy delete-account
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2';

const PHOTO_BUCKET = 'profile-photos';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Use POST' });

  const authorization = req.headers.get('Authorization');
  if (!authorization) return json(401, { error: 'Not signed in' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // Work out who is asking from their own token, never from the request body.
  const asUser = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: userData, error: userError } = await asUser.auth.getUser();
  const user = userData?.user;
  if (userError || !user) return json(401, { error: 'Not signed in' });

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

  // Photo files live at '<profile id>/<file>'. Remove them in pages of 100.
  for (;;) {
    const { data: files, error } = await admin.storage.from(PHOTO_BUCKET).list(user.id, { limit: 100 });
    if (error) return json(500, { error: 'Could not list photos' });
    if (!files || files.length === 0) break;
    const { error: removeError } = await admin.storage
      .from(PHOTO_BUCKET)
      .remove(files.map((f) => `${user.id}/${f.name}`));
    if (removeError) return json(500, { error: 'Could not delete photos' });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return json(500, { error: 'Could not delete account' });

  return json(200, { deleted: true });
});
