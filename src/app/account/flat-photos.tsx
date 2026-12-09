import { Image } from 'expo-image';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { Body, Button, Heading, Screen } from '@/components/ui';
import {
  addFlatPhoto,
  listFlatPhotos,
  MAX_FLAT_PHOTOS,
  removeFlatPhoto,
  type MyFlatPhoto,
} from '@/features/flat/photos';
import { colors, radius, space } from '@/theme';

export default function FlatPhotosScreen() {
  const [photos, setPhotos] = useState<MyFlatPhoto[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setPhotos(await listFlatPhotos());
    } catch (e) {
      setPhotos([]);
      Alert.alert('Photos', e instanceof Error ? e.message : 'Try again.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    listFlatPhotos()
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
      if (await addFlatPhoto(photos?.length ?? 0)) await load();
    } catch (e) {
      Alert.alert('Not added', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const onRemove = (photo: MyFlatPhoto) =>
    Alert.alert('Remove this photo?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await removeFlatPhoto(photo);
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
          title={busy ? 'Working…' : count >= MAX_FLAT_PHOTOS ? `${MAX_FLAT_PHOTOS} photos added` : 'Add a photo'}
          disabled={busy || photos === null || count >= MAX_FLAT_PHOTOS}
          onPress={onAdd}
        />
      }
    >
      <Heading>Photos of the flat</Heading>
      <Body muted>
        These never show on your profile. They go into a chat only when you send your flat there (the + button), so only
        people you’re talking to see them. Add the free room, the kitchen, the living room and the view.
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
  tile: { width: '31%', aspectRatio: 4 / 3, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.mist },
  img: { width: '100%', height: '100%' },
});
