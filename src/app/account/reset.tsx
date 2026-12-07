import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Body, Button, Field, Heading, Screen } from '@/components/ui';
import { sendPasswordReset } from '@/features/auth/api';
import { isEmail } from '@/features/auth/validation';
import { colors, fonts } from '@/theme';

export default function ResetPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setError(null);
    const outcome = await sendPasswordReset(email);
    setBusy(false);
    if (outcome.kind === 'checkEmail')
      router.push({ pathname: '/account/code', params: { email: outcome.email, purpose: 'recovery' } });
    else if (outcome.kind === 'error') setError(outcome.message);
  };

  return (
    <Screen
      footer={
        <Button title={busy ? 'One moment…' : 'Send me a code'} disabled={!isEmail(email) || busy} onPress={send} />
      }
    >
      <Heading>Reset your password</Heading>
      <Body muted>We’ll email you a 6-digit code. Type it in on the next screen and choose a new password.</Body>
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
      {error && <Text style={styles.error}>{error}</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  error: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 21, color: colors.terracotta },
});
