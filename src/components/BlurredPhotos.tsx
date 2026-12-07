// Blurred photo previews. The app only ever has the blurhash here, never the photo
// itself, so the blur cannot be removed on the phone: real photos are sent only
// once two people are connected (see supabase/migrations, profile_photos).

import { Image } from 'expo-image';
import { Dimensions, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radius, space } from '@/theme';

function LockBadge({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <View style={styles.lock}>
        <View style={styles.shackle} />
        <View style={styles.body} />
      </View>
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

/** A circle avatar showing the first photo, blurred. Falls back to an initial. */
export function BlurredAvatar({ hash, initial, size = 56 }: { hash?: string; initial: string; size?: number }) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (!hash) {
    return (
      <View style={[styles.initialAvatar, shape]}>
        <Text style={[styles.initial, { fontSize: size * 0.43 }]}>{initial}</Text>
      </View>
    );
  }
  return <Image placeholder={{ blurhash: hash }} style={shape} accessibilityIgnoresInvertColors />;
}

/**
 * Up to three blurred tiles with a note on what opens them, and a count of the rest.
 */
export function BlurredPhotoStrip({ hashes, note, height = 150 }: { hashes: string[]; note: string; height?: number }) {
  if (hashes.length === 0) return null;
  const shown = hashes.slice(0, 3);
  const more = hashes.length - shown.length;
  return (
    <View style={[styles.strip, { height }]} accessibilityLabel={`${hashes.length} photos, hidden. ${note}`}>
      {shown.map((hash, i) => (
        <Image key={i} placeholder={{ blurhash: hash }} style={[styles.tile, i === 0 && styles.tileMain]} />
      ))}
      <View style={styles.overlay} pointerEvents="none">
        <LockBadge label={note} />
        {more > 0 ? <Text style={styles.more}>+{more} more</Text> : null}
      </View>
    </View>
  );
}

/**
 * Photos after a match: swipe through them full width. `uris` are the real photos
 * (signed URLs from Supabase Storage). The demo has none, so it shows the preview
 * colours with a "Demo photo" tag instead.
 */
export function OpenPhotos({ hashes, uris, height = 300 }: { hashes: string[]; uris?: string[]; height?: number }) {
  if (hashes.length === 0) return null;
  return (
    <ScrollView
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      style={[styles.open, { height }]}
      accessibilityLabel={`${hashes.length} photos`}
    >
      {hashes.map((hash, i) => (
        <View key={i} style={{ width: OPEN_WIDTH, height }}>
          <Image source={uris?.[i]} placeholder={{ blurhash: hash }} contentFit="cover" style={StyleSheet.absoluteFill} />
          <View style={styles.counter}>
            <Text style={styles.counterText}>
              {i + 1} / {hashes.length}
              {uris?.[i] ? '' : ' · Demo photo'}
            </Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const OPEN_WIDTH = Dimensions.get('window').width - space.lg * 2;

const styles = StyleSheet.create({
  open: { borderRadius: radius.md, overflow: 'hidden', flexGrow: 0 },
  counter: {
    position: 'absolute',
    right: space.sm,
    bottom: space.sm,
    backgroundColor: 'rgba(20, 41, 75, 0.7)',
    borderRadius: 999,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
  },
  counterText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.white },
  initialAvatar: { backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: fonts.display, color: colors.white },
  strip: { flexDirection: 'row', gap: 4, borderRadius: radius.md, overflow: 'hidden' },
  tile: { flex: 1, height: '100%' },
  tileMain: { flex: 1.6 },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    padding: space.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: 'rgba(20, 41, 75, 0.82)',
    borderRadius: 999,
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    maxWidth: '100%',
  },
  pillText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.white, flexShrink: 1 },
  lock: { width: 12, height: 15, alignItems: 'center' },
  shackle: {
    width: 8,
    height: 7,
    borderWidth: 1.6,
    borderBottomWidth: 0,
    borderColor: colors.peach,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  body: { width: 12, height: 8, borderRadius: 2, backgroundColor: colors.peach },
  more: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.white,
    backgroundColor: 'rgba(20, 41, 75, 0.6)',
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
