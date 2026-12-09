// Apple's public iTunes Search API: no account or key needed.
// https://performance-partners.apple.com/search-api
// Profiles store only ids and names; pictures, previews and links come from here when shown.

import type { MusicArtist, MusicTrack } from './types';

const BASE = 'https://itunes.apple.com';
const COUNTRY = 'mt';

type SongResult = {
  trackId: number;
  trackName: string;
  artistId: number;
  artistName: string;
  collectionId: number;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
  collectionViewUrl?: string;
};

export type SongHit = MusicTrack & { artwork?: string };
export type ArtistHit = MusicArtist & { artwork?: string };

/** What to show for a stored id: a picture, a 30-second preview and a link to Apple Music. */
export type MusicDetails = { artwork?: string; previewUrl?: string; url?: string };

/** Apple's pictures and links, and nothing else, so nothing odd ends up on screen. */
const appleUrl = (u: string | undefined, hosts: RegExp) => {
  if (!u) return undefined;
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && hosts.test(url.hostname) ? u : undefined;
  } catch {
    return undefined;
  }
};
const artworkOf = (u?: string) => appleUrl(u, /(^|\.)mzstatic\.com$/)?.replace('100x100bb', '300x300bb');

async function get<T>(path: string, params: Record<string, string>): Promise<T[]> {
  const query = new URLSearchParams({ country: COUNTRY, ...params }).toString();
  const res = await fetch(`${BASE}/${path}?${query}`);
  if (!res.ok) throw new Error(`Music search isn’t available right now (${res.status}).`);
  const body = (await res.json()) as { results?: T[] };
  return body.results ?? [];
}

export async function searchSongs(term: string): Promise<SongHit[]> {
  if (!term.trim()) return [];
  const results = await get<SongResult>('search', { term: term.trim(), entity: 'song', limit: '15' });
  return results
    .filter((r) => r.trackId && r.trackName && r.artistName)
    .map((r) => ({ id: r.trackId, title: r.trackName, artist: r.artistName, artwork: artworkOf(r.artworkUrl100) }));
}

/** Artists matching `term`, each with one album for the picture. Found through their songs. */
export async function searchArtists(term: string): Promise<ArtistHit[]> {
  if (!term.trim()) return [];
  const results = await get<SongResult>('search', {
    term: term.trim(),
    entity: 'song',
    attribute: 'artistTerm',
    limit: '50',
  });
  const seen = new Map<number, ArtistHit>();
  for (const r of results) {
    if (!r.artistId || !r.artistName || !r.collectionId || seen.has(r.artistId)) continue;
    seen.set(r.artistId, {
      id: r.artistId,
      name: r.artistName,
      albumId: r.collectionId,
      artwork: artworkOf(r.artworkUrl100),
    });
  }
  return withoutJointCredits([...seen.values()]).slice(0, 10);
}

/** Drops joint credits ("Calvin Harris, Dua Lipa") when one of the artists is already listed on their own. */
export function withoutJointCredits<T extends { name: string }>(artists: T[]): T[] {
  const names = artists.map((a) => a.name.toLowerCase());
  return artists.filter((a) => {
    const name = a.name.toLowerCase();
    return !names.some((other) => other !== name && name.includes(other));
  });
}

/** Pictures, previews and links for songs and albums, by id, in one request. */
export async function lookupDetails(ids: number[]): Promise<Map<number, MusicDetails>> {
  const unique = [...new Set(ids)].filter((id) => Number.isInteger(id) && id > 0);
  const details = new Map<number, MusicDetails>();
  if (!unique.length) return details;
  const results = await get<SongResult & { wrapperType?: string }>('lookup', { id: unique.join(',') });
  for (const r of results) {
    const isSong = r.wrapperType === 'track';
    const id = isSong ? r.trackId : r.collectionId;
    details.set(id, {
      artwork: artworkOf(r.artworkUrl100),
      previewUrl: isSong ? appleUrl(r.previewUrl, /(^|\.)(itunes\.apple\.com|apple\.com)$/) : undefined,
      url: appleUrl(isSong ? r.trackViewUrl : r.collectionViewUrl, /^music\.apple\.com$/),
    });
  }
  return details;
}
