import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '@/features/auth/store';
import type { FlatPhoto } from '@/features/chat/store';
import { supabase } from '@/lib/supabase';

// Photos of your flat (supabase/migrations/20261215000000_flat_photos.sql). They're never on a profile:
// they go into a chat only when you send the flat's card. Files go to the private 'flat-photos' bucket
// under '<your id>/'. Roomies share one set, so the list holds both people's photos.

export const MAX_FLAT_PHOTOS = 8;
const BUCKET = 'flat-photos';
const MAX_WIDTH = 1600;

export type MyFlatPhoto = FlatPhoto & {
  id: string;
  /** Short-lived link for showing the photo. */
  url: string | null;
};

function myId(): string {
  const account = useAuth.getState().account;
  if (!supabase || !account || account.demo) throw new Error('Sign in with a real account to add photos of your flat.');
  return account.id;
}

/** Your flat photos, and your roomie's if you have one (the database decides which rows you see). */
export async function listFlatPhotos(): Promise<MyFlatPhoto[]> {
  myId();
  const { data, error } = await supabase!.from('flat_photos').select('id, storage_path, blurhash').order('created_at');
  if (error) throw new Error(`The flat photos couldn’t be loaded (${error.message}).`);
  if (!data.length) return [];
  const urls = await signFlatPhotos(data.map((r) => r.storage_path as string));
  return data.map((r) => ({
    id: r.id as string,
    path: r.storage_path as string,
    blurhash: r.blurhash as string,
    url: urls.get(r.storage_path as string) ?? null,
  }));
}

/** Short-lived links for flat photos you're allowed to see. Photos you can't see are left out. */
export async function signFlatPhotos(paths: string[]): Promise<Map<string, string>> {
  if (!supabase || !paths.length) return new Map();
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  return new Map(
    (data ?? []).filter((s) => s.signedUrl && !s.error).map((s) => [s.path as string, s.signedUrl as string]),
  );
}

/** Pick a photo, shrink it, make its blurhash and upload it. False if you cancelled. */
export async function addFlatPhoto(count: number): Promise<boolean> {
  const me = myId();
  if (count >= MAX_FLAT_PHOTOS) throw new Error(`You can add up to ${MAX_FLAT_PHOTOS} photos. Remove one first.`);

  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 3],
    quality: 1,
  });
  if (picked.canceled || !picked.assets[0]) return false;
  const asset = picked.assets[0];

  const context = ImageManipulator.manipulate(asset.uri);
  if (asset.width > MAX_WIDTH) context.resize({ width: MAX_WIDTH });
  const rendered = await context.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

  const blurhash = await Image.generateBlurhashAsync(saved.uri, [4, 3]);
  if (!blurhash) throw new Error('That photo couldn’t be read. Try another one.');

  const bytes = await new File(saved.uri).arrayBuffer();
  const path = `${me}/${Crypto.randomUUID()}.jpg`;
  const upload = await supabase!.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg' });
  if (upload.error) throw new Error(`The photo didn’t upload (${upload.error.message}).`);

  const row = await supabase!.from('flat_photos').insert({ profile_id: me, storage_path: path, blurhash });
  if (row.error) {
    await supabase!.storage.from(BUCKET).remove([path]);
    throw new Error(`The photo didn’t save (${row.error.message}).`);
  }
  return true;
}

export async function removeFlatPhoto(photo: MyFlatPhoto): Promise<void> {
  myId();
  const row = await supabase!.from('flat_photos').delete().eq('id', photo.id);
  if (row.error) throw new Error(`The photo wasn’t removed (${row.error.message}).`);
  await supabase!.storage.from(BUCKET).remove([photo.path]);
}

/** The photos to put on a flat card: path and blurhash only (links are made by whoever views it). */
export async function flatPhotosForCard(): Promise<FlatPhoto[]> {
  const account = useAuth.getState().account;
  if (!supabase || !account || account.demo) return [];
  const { data } = await supabase.from('flat_photos').select('storage_path, blurhash').order('created_at');
  return (data ?? []).map((r) => ({ path: r.storage_path as string, blurhash: r.blurhash as string }));
}
