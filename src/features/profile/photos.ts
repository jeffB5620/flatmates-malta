import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { useAuth } from '@/features/auth/store';
import { supabase } from '@/lib/supabase';

// Your profile photos. Files go to the private 'profile-photos' bucket under '<your id>/'.
// Each photo also gets a blurhash, made here on the phone: that blurred preview is all anyone
// sees until you match and they have a pass. New photos stay hidden until moderation approves them.

export const MAX_PHOTOS = 6;
const BUCKET = 'profile-photos';
const MAX_WIDTH = 1200;

export type MyPhoto = {
  id: string;
  storagePath: string;
  blurhash: string;
  position: number;
  approved: boolean;
  /** Short-lived link for showing the photo to you. */
  url: string | null;
};

function myId(): string {
  const account = useAuth.getState().account;
  if (!supabase || !account || account.demo) throw new Error('Sign in with a real account to add photos.');
  return account.id;
}

export async function listMyPhotos(): Promise<MyPhoto[]> {
  const me = myId();
  const { data, error } = await supabase!
    .from('profile_photos')
    .select('id, storage_path, blurhash, position, approved')
    .eq('profile_id', me)
    .order('position');
  if (error) throw new Error(`Your photos couldn’t be loaded (${error.message}).`);
  if (!data.length) return [];
  const signed = await supabase!.storage.from(BUCKET).createSignedUrls(
    data.map((r) => r.storage_path as string),
    3600,
  );
  const urlByPath = new Map((signed.data ?? []).map((s) => [s.path, s.signedUrl]));
  return data.map((r) => ({
    id: r.id as string,
    storagePath: r.storage_path as string,
    blurhash: r.blurhash as string,
    position: r.position as number,
    approved: r.approved as boolean,
    url: urlByPath.get(r.storage_path as string) ?? null,
  }));
}

/**
 * Lets you pick a photo, shrinks it, makes its blurhash and uploads it into the first free slot.
 * Returns false if you cancelled. Throws with a readable message if something failed.
 */
export async function addPhoto(existing: MyPhoto[]): Promise<boolean> {
  const me = myId();
  const used = new Set(existing.map((p) => p.position));
  const position = [0, 1, 2, 3, 4, 5].find((n) => !used.has(n));
  if (position === undefined) throw new Error(`You can have up to ${MAX_PHOTOS} photos. Remove one first.`);
  const profile = await supabase!.from('profiles').select('id').eq('id', me).maybeSingle();
  if (!profile.data) throw new Error('Finish setting up your profile first, then add photos.');

  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [4, 5],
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

  const row = await supabase!.from('profile_photos').insert({ profile_id: me, storage_path: path, blurhash, position });
  if (row.error) {
    await supabase!.storage.from(BUCKET).remove([path]);
    throw new Error(`The photo didn’t save (${row.error.message}).`);
  }
  return true;
}

export async function removePhoto(photo: MyPhoto): Promise<void> {
  myId();
  const row = await supabase!.from('profile_photos').delete().eq('id', photo.id);
  if (row.error) throw new Error(`The photo wasn’t removed (${row.error.message}).`);
  await supabase!.storage.from(BUCKET).remove([photo.storagePath]);
}
