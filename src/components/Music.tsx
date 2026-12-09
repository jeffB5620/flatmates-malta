import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, Section } from '@/components/ui';
import { lookupDetails, type MusicDetails } from '@/features/music/itunes';
import type { MusicArtist, MusicTrack } from '@/features/music/types';
import { colors, fonts, radius, space } from '@/theme';

/** Pictures, previews and Apple Music links for the given song and album ids, looked up from Apple. */
export function useMusicDetails(ids: number[]): Map<number, MusicDetails> {
  const key = ids.join(',');
  const [details, setDetails] = useState(new Map<number, MusicDetails>());
  useEffect(() => {
    let active = true;
    if (!key) return;
    lookupDetails(key.split(',').map(Number))
      .then((d) => active && setDetails(d))
      .catch(() => undefined); // No pictures is fine: names still show.
    return () => {
      active = false;
    };
  }, [key]);
  return details;
}

export function Artwork({ uri, size, round }: { uri?: string; size: number; round?: boolean }) {
  const shape = { width: size, height: size, borderRadius: round ? size / 2 : radius.sm };
  return uri ? (
    <Image source={{ uri }} style={shape} contentFit="cover" accessibilityIgnoresInvertColors />
  ) : (
    <View style={[shape, styles.placeholder]}>
      <Text style={styles.note}>♪</Text>
    </View>
  );
}

/** Plays Apple's 30-second preview. */
function PreviewButton({ url, title }: { url: string; title: string }) {
  const player = useAudioPlayer(url);
  const status = useAudioPlayerStatus(player);
  const playing = status.playing;
  useEffect(() => {
    if (status.didJustFinish) void player.seekTo(0);
  }, [status.didJustFinish, player]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={playing ? `Stop ${title}` : `Play a preview of ${title}`}
      onPress={() => (playing ? player.pause() : player.play())}
      hitSlop={8}
      style={styles.play}
    >
      <Text style={styles.playText}>{playing ? '❚❚' : '▶'}</Text>
    </Pressable>
  );
}

export function AnthemCard({ track, details }: { track: MusicTrack; details?: MusicDetails }) {
  return (
    <Card style={styles.anthem}>
      <Artwork uri={details?.artwork} size={64} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title} numberOfLines={2}>
          {track.title}
        </Text>
        <Text style={styles.artist} numberOfLines={1}>
          {track.artist}
        </Text>
        {details?.url ? (
          <Text
            accessibilityRole="link"
            style={styles.link}
            onPress={() => void Linking.openURL(details.url as string)}
          >
            Listen on Apple Music
          </Text>
        ) : null}
      </View>
      {details?.previewUrl ? <PreviewButton url={details.previewUrl} title={track.title} /> : null}
    </Card>
  );
}

/** "Their music" on a profile: anthem with a preview, and top artists (shared ones ticked). */
export function MusicSection({
  name,
  anthem,
  artists,
  sharedArtistIds,
}: {
  name: string;
  anthem?: MusicTrack;
  artists: MusicArtist[];
  sharedArtistIds: Set<number>;
}) {
  const details = useMusicDetails([...(anthem ? [anthem.id] : []), ...artists.map((a) => a.albumId)]);
  if (!anthem && !artists.length) return null;
  return (
    <Section title={`${name}’s music`}>
      {anthem ? (
        <View style={{ gap: space.xs }}>
          <Text style={styles.label}>My anthem</Text>
          <AnthemCard track={anthem} details={details.get(anthem.id)} />
        </View>
      ) : null}
      {artists.length ? (
        <View style={{ gap: space.xs }}>
          <Text style={styles.label}>Top artists</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.artists}>
            {artists.map((a) => (
              <View key={a.id} style={styles.artistItem}>
                <Artwork uri={details.get(a.albumId)?.artwork} size={72} round />
                <Text style={[styles.artistName, sharedArtistIds.has(a.id) && styles.shared]} numberOfLines={2}>
                  {sharedArtistIds.has(a.id) ? `✓ ${a.name}` : a.name}
                </Text>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}
      <Text style={styles.credit}>Music details from Apple Music.</Text>
    </Section>
  );
}

const styles = StyleSheet.create({
  placeholder: { backgroundColor: colors.peach, alignItems: 'center', justifyContent: 'center' },
  note: { fontFamily: fonts.bodySemiBold, fontSize: 20, color: colors.navy },
  anthem: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.navy },
  artist: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  link: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.terracotta, marginTop: 2 },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.white },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.muted },
  artists: { gap: space.md, paddingVertical: space.xs },
  artistItem: { alignItems: 'center', gap: 4 },
  artistName: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink, textAlign: 'center', width: 84 },
  shared: { color: colors.good },
  credit: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
});
