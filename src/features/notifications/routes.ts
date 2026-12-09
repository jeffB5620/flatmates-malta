import type { Href } from 'expo-router';

// The screen a notification opens. The server puts the path in the notification's data
// (see supabase/migrations/20261214000000_push.sql); only these three shapes are followed.

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const PATTERN = new RegExp(`^/(chat|group|profile)/(${UUID})$`, 'i');

export function routeForPath(path: unknown): Href | null {
  if (typeof path !== 'string') return null;
  const match = PATTERN.exec(path);
  if (!match) return null;
  const [, screen, id] = match;
  switch (screen.toLowerCase()) {
    case 'chat':
      return { pathname: '/chat/[id]', params: { id } };
    case 'group':
      return { pathname: '/group/[id]', params: { id } };
    default:
      return { pathname: '/profile/[id]', params: { id } };
  }
}
