/** A song, as stored on a profile ("My anthem"). Ids are Apple's iTunes ids. */
export type MusicTrack = { id: number; title: string; artist: string };

/** An artist, as stored on a profile ("Top artists"). `albumId` is one of their albums, for the picture. */
export type MusicArtist = { id: number; name: string; albumId: number };

export const MAX_TOP_ARTISTS = 5;

/** Checks a value read from the database, so a bad row never breaks a profile. */
export function asTrack(v: unknown): MusicTrack | null {
  if (!v || typeof v !== 'object') return null;
  const t = v as Record<string, unknown>;
  return typeof t.id === 'number' && typeof t.title === 'string' && typeof t.artist === 'string'
    ? { id: t.id, title: t.title, artist: t.artist }
    : null;
}

export function asArtists(v: unknown): MusicArtist[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter(
      (a): a is MusicArtist =>
        !!a &&
        typeof a === 'object' &&
        typeof (a as MusicArtist).id === 'number' &&
        typeof (a as MusicArtist).name === 'string' &&
        typeof (a as MusicArtist).albumId === 'number',
    )
    .slice(0, MAX_TOP_ARTISTS)
    .map(({ id, name, albumId }) => ({ id, name, albumId }));
}
