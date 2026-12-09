import { supabase } from '@/lib/supabase';

// Which notifications someone wants. Stored on the server (notification_settings), which checks
// them before sending anything. No saved row means everything is on.

export type PushPrefs = { messages: boolean; likes: boolean; matches: boolean };

export const ALL_ON: PushPrefs = { messages: true, likes: true, matches: true };

export async function loadPushPrefs(userId: string): Promise<PushPrefs> {
  if (!supabase) return ALL_ON;
  const { data, error } = await supabase
    .from('notification_settings')
    .select('messages, likes, matches')
    .eq('profile_id', userId)
    .maybeSingle<PushPrefs>();
  if (error) throw new Error(error.message);
  return data ?? ALL_ON;
}

export async function savePushPrefs(userId: string, prefs: PushPrefs): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('notification_settings')
    .upsert({ profile_id: userId, ...prefs }, { onConflict: 'profile_id' });
  if (error) throw new Error(error.message);
}
