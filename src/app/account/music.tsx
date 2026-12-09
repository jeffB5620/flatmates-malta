import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AnthemCard, Artwork, useMusicDetails } from '@/components/Music';
import { Body, Button, ChipGroup, Field, Heading, Screen, Section } from '@/components/ui';
import { searchArtists, searchSongs, type ArtistHit, type SongHit } from '@/features/music/itunes';
import { MAX_TOP_ARTISTS, type MusicArtist, type MusicTrack } from '@/features/music/types';
import { usePeople } from '@/features/people/store';
import { useDraft } from '@/features/profile/draft';
import { saveMyMusic } from '@/features/profile/sync';
import { colors, fonts, space } from '@/theme';

type Mode = 'anthem' | 'artists';
const MODES = [
  { value: 'anthem', label: 'My anthem' },
  { value: 'artists', label: 'Top artists' },
] as const satisfies readonly { value: Mode; label: string }[];

/** Searches Apple Music as you type (after a short pause). */
function useSearch(mode: Mode, term: string) {
  const [results, setResults] = useState<(SongHit | ArtistHit)[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (term.trim().length < 2) {
        setResults([]);
        return;
      }
      setBusy(true);
      setError(null);
      (mode === 'anthem' ? searchSongs(term) : searchArtists(term))
        .then((r) => active && setResults(r))
        .catch((e: Error) => active && setError(e.message))
        .finally(() => active && setBusy(false));
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [mode, term]);
  return { results, busy, error };
}

function ResultRow({
  artwork,
  title,
  subtitle,
  round,
  disabled,
  onPress,
}: {
  artwork?: string;
  title: string;
  subtitle?: string;
  round?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title} by ${subtitle}` : title}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, (pressed || disabled) && { opacity: 0.5 }]}
    >
      <Artwork uri={artwork} size={48} round={round} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.rowSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Text style={styles.add}>{disabled ? '✓' : '+'}</Text>
    </Pressable>
  );
}

export default function MusicScreen() {
  const [anthem, setAnthem] = useState<MusicTrack | null>(() => useDraft.getState().anthem);
  const [artists, setArtists] = useState<MusicArtist[]>(() => useDraft.getState().topArtists ?? []);
  const [mode, setMode] = useState<Mode>('anthem');
  const [term, setTerm] = useState('');
  const [saving, setSaving] = useState(false);
  const { results, busy, error } = useSearch(mode, term);
  const details = useMusicDetails([...(anthem ? [anthem.id] : []), ...artists.map((a) => a.albumId)]);
  const full = artists.length >= MAX_TOP_ARTISTS;

  const save = async () => {
    setSaving(true);
    try {
      await saveMyMusic(anthem, artists);
    } catch (e) {
      Alert.alert('Not saved', (e as Error).message);
      setSaving(false);
      return;
    }
    useDraft.getState().set({ anthem, topArtists: artists });
    void usePeople.getState().refresh();
    router.back();
  };

  return (
    <Screen footer={<Button title={saving ? 'Saving…' : 'Save'} disabled={saving} onPress={() => void save()} />}>
      <Heading>Your music</Heading>
      <Body muted>
        Pick a song that sums you up and up to {MAX_TOP_ARTISTS} artists you love. They show on your profile, and
        artists you share with someone count towards your match.
      </Body>

      <Section title="My anthem">
        {anthem ? (
          <View style={{ gap: space.xs }}>
            <AnthemCard track={anthem} details={details.get(anthem.id)} />
            <Text accessibilityRole="button" style={styles.remove} onPress={() => setAnthem(null)}>
              Remove
            </Text>
          </View>
        ) : (
          <Body muted>None yet. Search for a song below.</Body>
        )}
      </Section>

      <Section title={`Top artists (${artists.length} of ${MAX_TOP_ARTISTS})`}>
        {artists.length ? (
          <View style={styles.chosen}>
            {artists.map((a) => (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${a.name}`}
                onPress={() => setArtists((list) => list.filter((x) => x.id !== a.id))}
                style={styles.chosenArtist}
              >
                <Artwork uri={details.get(a.albumId)?.artwork} size={56} round />
                <Text style={styles.chosenName} numberOfLines={2}>
                  {a.name}
                </Text>
                <Text style={styles.remove}>Remove</Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Body muted>None yet. Switch to Top artists below to search.</Body>
        )}
      </Section>

      <Section title="Search Apple Music">
        <ChipGroup options={MODES} value={mode} onChange={setMode} />
        <Field
          label={mode === 'anthem' ? 'Song or artist' : 'Artist'}
          placeholder={mode === 'anthem' ? 'e.g. Yellow Coldplay' : 'e.g. Dua Lipa'}
          value={term}
          onChangeText={setTerm}
          autoCorrect={false}
          returnKeyType="search"
        />
        {busy ? <ActivityIndicator color={colors.terracotta} /> : null}
        {error ? <Body muted>{error}</Body> : null}
        {!busy && !error && term.trim().length >= 2 && !results.length ? <Body muted>Nothing found.</Body> : null}
        <View>
          {mode === 'anthem'
            ? (results as SongHit[]).map((s) => (
                <ResultRow
                  key={s.id}
                  artwork={s.artwork}
                  title={s.title}
                  subtitle={s.artist}
                  disabled={anthem?.id === s.id}
                  onPress={() => setAnthem({ id: s.id, title: s.title, artist: s.artist })}
                />
              ))
            : (results as ArtistHit[]).map((a) => {
                const chosen = artists.some((x) => x.id === a.id);
                return (
                  <ResultRow
                    key={a.id}
                    artwork={a.artwork}
                    title={a.name}
                    round
                    disabled={chosen || full}
                    onPress={() => setArtists((list) => [...list, { id: a.id, name: a.name, albumId: a.albumId }])}
                  />
                );
              })}
        </View>
        {mode === 'artists' && full ? <Body muted>Remove an artist to add another.</Body> : null}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: colors.navy },
  rowSubtitle: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  add: { fontFamily: fonts.bodySemiBold, fontSize: 22, color: colors.terracotta, paddingHorizontal: space.xs },
  remove: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.terracotta },
  chosen: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  chosenArtist: { width: 84, alignItems: 'center', gap: 4 },
  chosenName: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink, textAlign: 'center' },
});
