import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Body, Button, Field, Heading, Screen } from '@/components/ui';
import { confirmSignUp, resendSignUpCode, resetPassword, sendPasswordReset } from '@/features/auth/api';
import { isEmailCode, passwordProblem } from '@/features/auth/validation';
import { afterSignIn, finishOnboarding } from '@/features/profile/finish';
import { isBackendConfigured } from '@/lib/supabase';
import { colors, fonts } from '@/theme';

// The code from the email: confirms a new account, or lets someone set a new password.
export default function EnterCode() {
  const { email = '', purpose } = useLocalSearchParams<{ email: string; purpose: 'signup' | 'recovery' }>();
  const recovery = purpose === 'recovery';
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; isError: boolean } | null>(null);

  const problem = recovery && password.length > 0 ? passwordProblem(password) : null;
  const canSubmit = isEmailCode(code) && (!recovery || passwordProblem(password) === null) && !busy;

  const submit = async () => {
    setBusy(true);
    setNote(null);
    const outcome = recovery ? await resetPassword(email, code, password) : await confirmSignUp(email, code);
    setBusy(false);
    if (outcome.kind === 'signedIn') void (recovery ? afterSignIn : finishOnboarding)();
    else if (outcome.kind === 'error') setNote({ text: outcome.message, isError: true });
  };

  const resend = async () => {
    const outcome = recovery ? await sendPasswordReset(email) : await resendSignUpCode(email);
    setNote(
      outcome.kind === 'error'
        ? { text: outcome.message, isError: true }
        : { text: 'We’ve sent a new code.', isError: false },
    );
  };

  return (
    <Screen
      footer={
        <Button
          title={busy ? 'One moment…' : recovery ? 'Save new password' : 'Confirm'}
          disabled={!canSubmit}
          onPress={submit}
        />
      }
    >
      <Heading>Check your email</Heading>
      <Body muted>
        We sent a 6-digit code to {email}. It can take a minute to arrive, and may land in spam.
        {!isBackendConfigured ? ' (Demo: any 6 digits work.)' : ''}
      </Body>
      <Field
        label="Code"
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        placeholder="123456"
        style={styles.code}
      />
      {recovery && (
        <Field
          label="New password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          placeholder="At least 8 characters"
        />
      )}
      {problem && <Text style={styles.hint}>{problem}</Text>}
      {note && <Text style={[styles.note, note.isError && { color: colors.terracotta }]}>{note.text}</Text>}
      <Pressable accessibilityRole="button" onPress={resend} hitSlop={8}>
        <Text style={styles.link}>Send a new code</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  code: { fontSize: 24, letterSpacing: 8 },
  hint: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  note: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21, color: colors.good },
  link: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.navy, textAlign: 'center' },
});
