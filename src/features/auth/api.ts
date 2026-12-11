import * as AppleAuthentication from 'expo-apple-authentication';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Crypto from 'expo-crypto';

import { useChat } from '@/features/chat/store';
import { forgetThisPhone } from '@/features/notifications/push';
import { useDraft } from '@/features/profile/draft';
import { supabase } from '@/lib/supabase';

import { useAuth, type Provider } from './store';
import { friendlyAuthError } from './validation';

// Sign-in for email/password, Apple and Google. Apple and Google hand the app an ID token,
// which goes to supabase.auth.signInWithIdToken: no browser, no redirect URLs.
// Emails (confirming an account, resetting a password) carry a 6-digit code typed into the app,
// so no link has to open the app either.
// Without a backend every function signs in a demo account kept on this phone.

export type Outcome =
  | { kind: 'signedIn' }
  | { kind: 'checkEmail'; email: string }
  | { kind: 'cancelled' }
  | { kind: 'error'; message: string };

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

function signInDemo(provider: Provider, email: string | null): Outcome {
  useAuth.getState().setAccount({ id: `demo-${Date.now()}`, email, provider, demo: true });
  return { kind: 'signedIn' };
}

function fail(error: unknown): Outcome {
  const message = error instanceof Error ? error.message : String(error);
  return { kind: 'error', message: friendlyAuthError(message) };
}

/**
 * Like fail(), but when there's no plain sentence for the error it shows Google's or
 * Supabase's own reason (and code), so a failed Google sign-in can be diagnosed.
 */
function failGoogle(error: unknown): Outcome {
  const message = error instanceof Error ? error.message : String(error);
  const friendly = friendlyAuthError(message);
  if (friendly !== friendlyAuthError('')) return { kind: 'error', message: friendly };
  const code = (error as { code?: unknown } | null)?.code;
  const reason =
    code !== undefined && code !== null && !message.includes(String(code)) ? `${code}: ${message}` : message;
  return {
    kind: 'error',
    message: `Google sign-in didn’t work (${reason || 'no reason given'}). Try again, or use email.`,
  };
}

export async function signUpWithEmail(email: string, password: string): Promise<Outcome> {
  const address = email.trim().toLowerCase();
  if (!supabase) return signInDemo('email', address);
  const { data, error } = await supabase.auth.signUp({ email: address, password });
  if (error) return fail(error);
  // With "Confirm email" on (the default) there is no session until the emailed code is entered.
  return data.session ? { kind: 'signedIn' } : { kind: 'checkEmail', email: address };
}

export async function signInWithEmail(email: string, password: string): Promise<Outcome> {
  const address = email.trim().toLowerCase();
  if (!supabase) return signInDemo('email', address);
  const { error } = await supabase.auth.signInWithPassword({ email: address, password });
  return error ? fail(error) : { kind: 'signedIn' };
}

/** Confirms a new account with the code from the sign-up email. */
export async function confirmSignUp(email: string, code: string): Promise<Outcome> {
  if (!supabase) return signInDemo('email', email);
  const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'signup' });
  return error ? fail(error) : { kind: 'signedIn' };
}

export async function resendSignUpCode(email: string): Promise<Outcome> {
  if (!supabase) return { kind: 'checkEmail', email };
  const { error } = await supabase.auth.resend({ email, type: 'signup' });
  return error ? fail(error) : { kind: 'checkEmail', email };
}

/** Emails a 6-digit code for setting a new password. */
export async function sendPasswordReset(email: string): Promise<Outcome> {
  const address = email.trim().toLowerCase();
  if (!supabase) return { kind: 'checkEmail', email: address };
  const { error } = await supabase.auth.resetPasswordForEmail(address);
  return error ? fail(error) : { kind: 'checkEmail', email: address };
}

/** Signs in with the reset code, then sets the new password. */
export async function resetPassword(email: string, code: string, newPassword: string): Promise<Outcome> {
  if (!supabase) return signInDemo('email', email);
  const verified = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'recovery' });
  if (verified.error) return fail(verified.error);
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return error ? fail(error) : { kind: 'signedIn' };
}

export async function appleSignInAvailable(): Promise<boolean> {
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

export async function signInWithApple(): Promise<Outcome> {
  if (!supabase) return signInDemo('apple', null);
  try {
    // Apple gets the hashed nonce; Supabase gets the raw one and checks they match.
    const rawNonce = Crypto.randomUUID();
    const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
    if (!credential.identityToken) return { kind: 'error', message: 'Apple didn’t send a sign-in token. Try again.' };
    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'apple',
      token: credential.identityToken,
      nonce: rawNonce,
    });
    if (error) return fail(error);
    // Apple shares the name only the first time someone signs in, so keep it.
    const givenName = credential.fullName?.givenName;
    if (givenName && !useDraft.getState().firstName) useDraft.getState().set({ firstName: givenName });
    return { kind: 'signedIn' };
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return { kind: 'cancelled' };
    return fail(e);
  }
}

export async function signInWithGoogle(): Promise<Outcome> {
  if (!supabase) return signInDemo('google', null);
  if (isExpoGo) {
    return { kind: 'error', message: 'Google sign-in works in the app’s own build, not in Expo Go.' };
  }
  try {
    // Loaded here, not at the top, because the native module is missing in Expo Go.
    const { GoogleSignin, isCancelledResponse, isSuccessResponse } =
      await import('@react-native-google-signin/google-signin');
    GoogleSignin.configure({
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    });
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) return { kind: 'cancelled' };
    if (!isSuccessResponse(response) || !response.data.idToken) {
      return { kind: 'error', message: 'Google didn’t send a sign-in token. Try again.' };
    }
    const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: response.data.idToken });
    if (error) return failGoogle(error);
    const givenName = response.data.user.givenName;
    if (givenName && !useDraft.getState().firstName) useDraft.getState().set({ firstName: givenName });
    return { kind: 'signedIn' };
  } catch (e) {
    return failGoogle(e);
  }
}

/** Forgets everything kept on this phone: profile draft, chats and the account. */
function clearLocalData() {
  useDraft.getState().reset();
  useChat.getState().reset();
  useAuth.getState().setAccount(null);
}

export async function signOut(): Promise<void> {
  // Remove this phone's push token while still signed in, so the next person here gets none of ours.
  await forgetThisPhone();
  if (supabase) await supabase.auth.signOut();
  clearLocalData();
}

/**
 * Deletes the account and everything in it (Apple and Google require this in the app).
 * The delete-account edge function removes the photo files and the auth user; the
 * database rows go with it (every table cascades from auth.users).
 */
export async function deleteAccount(): Promise<{ ok: true } | { ok: false; message: string }> {
  if (supabase) {
    // The account's push tokens also go with it on the server (they cascade from auth.users).
    await forgetThisPhone();
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error) return { ok: false, message: 'Your account couldn’t be deleted. Try again, or contact us.' };
    await supabase.auth.signOut({ scope: 'local' });
  }
  clearLocalData();
  return { ok: true };
}
