import { useAuth } from '@/features/auth/store';
import type { MusicArtist, MusicTrack } from '@/features/music/types';
import { supabase } from '@/lib/supabase';

import { useDraft } from './draft';
import { draftToRows, rowsToDraftPatch, type HostRow, type ProfileRow } from './rows';

// Saves your profile to Supabase and loads it back (for example on a new phone).
// Without a backend, or with a demo account, the profile only lives on the phone and these do nothing.

function signedInUserId(): string | null {
  const account = useAuth.getState().account;
  return supabase && account && !account.demo ? account.id : null;
}

/** Writes the draft to `profiles` (and `host_details` for hosts). Throws with a readable message on failure. */
export async function saveMyProfile(): Promise<void> {
  const userId = signedInUserId();
  if (!supabase || !userId) return;
  const { profile, host } = draftToRows(useDraft.getState(), userId);

  // Insert the first time, update after that. (Not upsert: an upsert also rewrites the id,
  // and nobody is allowed to change an id, so it is refused.)
  const { id, ...profileFields } = profile;
  const existing = await supabase.from('profiles').select('id').eq('id', id).maybeSingle();
  const saved = existing.data
    ? await supabase.from('profiles').update(profileFields).eq('id', id)
    : await supabase.from('profiles').insert(profile);
  if (saved.error) throw new Error(`Your profile couldn’t be saved (${saved.error.message}).`);

  if (host) {
    const { profile_id, ...hostFields } = host;
    const hasRoom = await supabase.from('host_details').select('profile_id').eq('profile_id', profile_id).maybeSingle();
    const room = hasRoom.data
      ? await supabase.from('host_details').update(hostFields).eq('profile_id', profile_id)
      : await supabase.from('host_details').insert(host);
    if (room.error) throw new Error(`Your room couldn’t be saved (${room.error.message}).`);
  } else {
    // Switched from host to seeker: take the room down.
    await supabase.from('host_details').delete().eq('profile_id', userId);
  }
}

/** Saves "My anthem" and "Top artists" (kept apart from the rest of the profile). */
export async function saveMyMusic(anthem: MusicTrack | null, topArtists: MusicArtist[]): Promise<void> {
  const userId = signedInUserId();
  if (!supabase || !userId) return;
  const { error } = await supabase.from('profiles').update({ anthem, top_artists: topArtists }).eq('id', userId);
  if (error) throw new Error(`Your music couldn’t be saved (${error.message}).`);
}

/**
 * Loads your saved profile into the draft, with who you said Interested in and any passes.
 * 'none': no saved profile (start sign-up). 'needsHostPass': a host who hasn't paid yet.
 */
export async function loadMyProfile(): Promise<'none' | 'complete' | 'needsHostPass'> {
  const userId = signedInUserId();
  if (!supabase || !userId) return 'none';

  const nowIso = new Date().toISOString();
  const [profile, host, interests, passes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle<ProfileRow>(),
    supabase.from('host_details').select('*').eq('profile_id', userId).maybeSingle<HostRow>(),
    supabase.from('interests').select('to_id').eq('from_id', userId).eq('status', 'interested'),
    supabase.from('passes').select('kind').eq('profile_id', userId).lte('starts_at', nowIso).gte('ends_at', nowIso),
  ]);
  if (profile.error) throw new Error(`Your profile couldn’t be loaded (${profile.error.message}).`);
  if (!profile.data) return 'none';

  const draft = useDraft.getState();
  const kinds = (passes.data ?? []).map((r) => r.kind as string);
  const hasHostPass = draft.host.hasHostPass || kinds.includes('host_pass');
  const patch = rowsToDraftPatch(profile.data, host.data ?? null, draft);
  const needsHostPass = patch.role === 'host' && !hasHostPass;
  draft.set({
    ...patch,
    host: { ...(patch.host ?? draft.host), hasHostPass },
    hasPass: draft.hasPass || kinds.length > 0,
    interestedIds: (interests.data ?? []).map((r) => r.to_id as string),
    onboarded: !needsHostPass,
  });
  return needsHostPass ? 'needsHostPass' : 'complete';
}

/**
 * Checks for active passes, so a pass bought on another phone (or added for testing) shows up
 * without signing in again. Only ever turns a pass on: the phone's demo purchase stays until payments are live.
 * Returns the kinds of active pass found ('seeker_pass', 'host_pass').
 */
export async function refreshMyPasses(): Promise<string[]> {
  const userId = signedInUserId();
  if (!supabase || !userId) return [];
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('passes')
    .select('kind')
    .eq('profile_id', userId)
    .lte('starts_at', nowIso)
    .gte('ends_at', nowIso);
  if (error || !data.length) return [];
  const draft = useDraft.getState();
  const kinds = data.map((r) => r.kind as string);
  draft.set({
    hasPass: true,
    host: { ...draft.host, hasHostPass: draft.host.hasHostPass || kinds.includes('host_pass') },
  });
  return kinds;
}
