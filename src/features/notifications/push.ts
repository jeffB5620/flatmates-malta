import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/features/auth/store';
import { supabase } from '@/lib/supabase';

import { routeForPath } from './routes';

// Push notifications on this phone. The server decides what to send and to whom
// (supabase/migrations/20261214000000_push.sql and the send-push Edge Function); this file asks
// for permission, saves this phone's Expo push token for the signed-in person, removes it on
// sign-out, and opens the right screen when a notification is tapped.

/** The screen on show, so a message for the chat you're reading doesn't also pop up a banner. */
let pathOnScreen: string | null = null;

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const here = notification.request.content.data?.path === pathOnScreen;
    return { shouldShowBanner: !here, shouldShowList: !here, shouldPlaySound: !here, shouldSetBadge: false };
  },
});

/** The token saved for this phone, so signing out can remove it. */
let savedToken: string | null = null;

const projectId = (): string | undefined =>
  (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;

const signedInForReal = () => {
  const account = useAuth.getState().account;
  return supabase !== null && account !== null && !account.demo;
};

export type PushStatus = 'granted' | 'denied' | 'undetermined' | 'unavailable';

async function saveToken(token: string): Promise<void> {
  if (!supabase || !signedInForReal()) return;
  const { error } = await supabase.rpc('save_push_token', {
    push_token: token,
    device_platform: Platform.OS === 'ios' ? 'ios' : 'android',
  });
  if (error) console.warn('[push] could not save this phone', error.message);
  else savedToken = token;
}

async function registerThisPhone(): Promise<PushStatus> {
  // The simulator can't get a push token, and without an EAS project id Expo can't make one.
  const id = projectId();
  if (!Device.isDevice || !id) return 'unavailable';
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
  await saveToken(token);
  return 'granted';
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Messages and matches',
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/** Whether notifications are allowed on this phone, without asking. */
export async function pushStatus(): Promise<PushStatus> {
  try {
    return (await Notifications.getPermissionsAsync()).status as PushStatus;
  } catch {
    return 'unavailable';
  }
}

/**
 * Asks for permission (iOS shows its question only once, ever) and saves this phone.
 * Called after sign-up and after signing in, never on first launch. Never throws.
 */
export async function askForPush(): Promise<PushStatus> {
  if (!signedInForReal()) return 'unavailable';
  try {
    await ensureAndroidChannel();
    let { status } = await Notifications.getPermissionsAsync();
    if (status === 'undetermined') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return status as PushStatus;
    return await registerThisPhone();
  } catch (e) {
    console.warn('[push] registration failed', e instanceof Error ? e.message : e);
    return 'unavailable';
  }
}

/** Saves this phone again if notifications are already allowed. Never asks. */
async function refreshPush(): Promise<void> {
  if (!signedInForReal()) return;
  try {
    await ensureAndroidChannel();
    if ((await Notifications.getPermissionsAsync()).status === 'granted') await registerThisPhone();
  } catch (e) {
    console.warn('[push] refresh failed', e instanceof Error ? e.message : e);
  }
}

/** Stops notifications to this phone. Called just before signing out (while still signed in). */
export async function forgetThisPhone(): Promise<void> {
  if (!supabase || !savedToken) return;
  try {
    await supabase.from('push_tokens').delete().eq('token', savedToken);
  } catch {
    // Signing out goes ahead anyway; Expo reports the phone gone if the app is removed.
  }
  savedToken = null;
}

/**
 * Mount once in the root layout, once the navigator is on screen (`ready`). Keeps this phone's
 * token saved for whoever is signed in, and opens the screen a tapped notification points to,
 * including the one that launched the app.
 */
export function usePushNotifications(ready: boolean) {
  const accountId = useAuth((s) => (s.account && !s.account.demo ? s.account.id : null));
  const pathname = usePathname();
  const lastResponse = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    pathOnScreen = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!accountId) return;
    void refreshPush();
    const sub = Notifications.addPushTokenListener(() => void refreshPush());
    return () => sub.remove();
  }, [accountId]);

  useEffect(() => {
    if (!ready || !accountId || !lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const key = lastResponse.notification.request.identifier;
    if (handled.current === key) return;
    handled.current = key;
    Notifications.clearLastNotificationResponse();
    const href = routeForPath(lastResponse.notification.request.content.data?.path);
    // Let the start screen send you to your matches first, so Back from the chat lands there.
    if (href) setTimeout(() => router.push(href), 0);
  }, [ready, accountId, lastResponse]);
}
