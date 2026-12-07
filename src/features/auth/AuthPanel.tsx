import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Field } from '@/components/ui';
import { isBackendConfigured } from '@/lib/supabase';
import { colors, fonts, radius, space } from '@/theme';

import {
  appleSignInAvailable,
  signInWithApple,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  type Outcome,
} from './api';
import { isEmail, passwordProblem } from './validation';

type Mode = 'create' | 'signIn';

/** Apple, Google and email sign-in, shared by "Save your profile" and "Sign in". */
export function AuthPanel({ mode, onSignedIn }: { mode: Mode; onSignedIn: () => void }) {
  const [apple, setApple] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Demo accounts don't call Apple, so show the button on any iPhone.
    if (Platform.OS === 'ios') appleSignInAvailable().then((ok) => setApple(ok || !isBackendConfigured));
  }, []);

  const handle = async (attempt: () => Promise<Outcome>) => {
    setBusy(true);
    setError(null);
    const outcome = await attempt();
    setBusy(false);
    if (outcome.kind === 'signedIn') onSignedIn();
    else if (outcome.kind === 'checkEmail')
      router.push({ pathname: '/account/code', params: { email: outcome.email, purpose: 'signup' } });
    else if (outcome.kind === 'error') setError(outcome.message);
  };

  const newPasswordProblem = mode === 'create' && password.length > 0 ? passwordProblem(password) : null;
  const canSubmit =
    isEmail(email) && (mode === 'create' ? passwordProblem(password) === null : password.length > 0) && !busy;

  return (
    <View style={{ gap: space.md }}>
      {!isBackendConfigured && (
        <Card style={styles.demo}>
          <Text style={styles.demoText}>
            Accounts aren’t connected yet. For now this keeps you signed in on this phone only.
          </Text>
        </Card>
      )}

      {apple && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => handle(signInWithApple)}
          style={({ pressed }) => [styles.apple, pressed && { opacity: 0.85 }]}
        >
          <SymbolView name="apple.logo" tintColor={colors.white} size={20} />
          <Text style={styles.appleText}>{mode === 'create' ? 'Sign up with Apple' : 'Sign in with Apple'}</Text>
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => handle(signInWithGoogle)}
        style={({ pressed }) => [styles.google, pressed && { opacity: 0.85 }]}
      >
        <Text style={styles.googleG}>G</Text>
        <Text style={styles.googleText}>{mode === 'create' ? 'Sign up with Google' : 'Sign in with Google'}</Text>
      </Pressable>

      <View style={styles.divider}>
        <View style={styles.rule} />
        <Text style={styles.dividerText}>or with email</Text>
        <View style={styles.rule} />
      </View>

      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        placeholder="you@example.com"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
        textContentType={mode === 'create' ? 'newPassword' : 'password'}
        placeholder={mode === 'create' ? 'At least 8 characters' : undefined}
      />
      {newPasswordProblem && <Text style={styles.hint}>{newPasswordProblem}</Text>}
      {error && (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
      <Button
        title={busy ? 'One moment…' : mode === 'create' ? 'Create account' : 'Sign in'}
        disabled={!canSubmit}
        onPress={() =>
          handle(() => (mode === 'create' ? signUpWithEmail(email, password) : signInWithEmail(email, password)))
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  demo: { backgroundColor: colors.mist, borderColor: colors.mist },
  demoText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.navy },
  // Drawn by hand to Apple's button guidelines (black, Apple logo, system-style label),
  // because the native button isn't in Expo Go.
  apple: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: '#000000',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  appleText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.white },
  google: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  googleG: { fontFamily: fonts.bodySemiBold, fontSize: 18, color: '#4285F4' },
  googleText: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.ink },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginVertical: space.xs },
  rule: { flex: 1, height: 1, backgroundColor: colors.line },
  dividerText: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  error: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21, color: colors.terracotta },
});
