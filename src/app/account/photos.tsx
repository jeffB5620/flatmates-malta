import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Heading, Screen } from '@/components/ui';
import { addPhoto, listMyPhotos, MAX_PHOTOS, removePhoto, type MyPhoto } from '@/features/profile/photos';
import { colors, fonts, radius, space } from '@/theme';

export default function PhotosScreen() {
  const [photos, setPhotos] = useState<MyPhoto[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPhotos(await listMyPhotos());
    } catch (e) {
      setPhotos([]);
      Alert.alert('Photos', e instanceof Error ? e.message : 'Try again.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    listMyPhotos()
      .then((list) => active && setPhotos(list))
      .catch((e: unknown) => {
        if (!active) return;
        setPhotos([]);
        Alert.alert('Photos', e instanceof Error ? e.message : 'Try again.');
      });
    return () => {
      active = false;
    };
  }, []);

  const onAdd = async () => {
    setBusy(true);
    try {
      if (await addPhoto(photos ?? [])) await load();
    } catch (e) {
      Alert.alert('Not added', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const onRemove = (photo: MyPhoto) =>
    Alert.alert('Remove this photo?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await removePhoto(photo);
            await load();
          } catch (e) {
            Alert.alert('Not removed', e instanceof Error ? e.message : 'Try again.');
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  const count = photos?.length ?? 0;

  return (
    <Screen
      footer={
        <Button
          title={busy ? 'Working…' : count >= MAX_PHOTOS ? `${MAX_PHOTOS} photos added` : 'Add a photo'}
          disabled={busy || photos === null || count >= MAX_PHOTOS}
          onPress={onAdd}
        />
      }
    >
      <Heading>Your photos</Heading>
      <Body muted>
        Other people see a blurred version until you both say Interested and they have a pass. New photos are checked
        before they show to anyone.
      </Body>
      {photos === null ? (
        <ActivityIndicator color={colors.navy} />
      ) : (
        <View style={styles.grid}>
          {photos.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              accessibilityLabel="Remove photo"
              onPress={() => onRemove(p)}
              style={styles.tile}
            >
              <Image
                source={p.url ? { uri: p.url } : undefined}
                placeholder={{ blurhash: p.blurhash }}
                style={styles.img}
              />
              {!p.approved && (
                <View style={styles.pending}>
                  <Text style={styles.pendingText}>Being checked</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      )}
      {count > 0 && <Body muted>Tap a photo to remove it.</Body>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { width: '31%', aspectRatio: 4 / 5, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.mist },
  img: { width: '100%', height: '100%' },
  pending: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingVertical: 4,
    backgroundColor: 'rgba(20,41,75,0.7)',
  },
  pendingText: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.white, textAlign: 'center' },
});
