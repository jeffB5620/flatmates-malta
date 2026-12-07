import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Card, Heading, Label, Screen } from '@/components/ui';
import { deleteAccount, signOut } from '@/features/auth/api';
import { useAuth } from '@/features/auth/store';
import { useDraft } from '@/features/profile/draft';
import { colors, fonts, space } from '@/theme';

const PROVIDER_LABEL = { email: 'email and password', apple: 'Apple', google: 'Google' } as const;

export default function AccountScreen() {
  const account = useAuth((s) => s.account);
  const firstName = useDraft((s) => s.firstName);
  const [busy, setBusy] = useState(false);

  const leave = () => {
    router.dismissAll();
    router.replace('/');
  };

  const confirmSignOut = () =>
    Alert.alert(
      'Sign out?',
      account?.demo ? 'This is a demo account, so your profile on this phone is cleared.' : undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          onPress: async () => {
            await signOut();
            leave();
          },
        },
      ],
    );

  const confirmDelete = () =>
    Alert.alert(
      'Delete your account?',
      'This removes your profile, photos, matches and messages for good. It can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            const result = await deleteAccount();
            setBusy(false);
            if (result.ok) leave();
            else Alert.alert('Not deleted', result.message);
          },
        },
      ],
    );

  return (
    <Screen>
      <Heading>{firstName ? `${firstName}’s account` : 'Your account'}</Heading>
      <Card style={{ gap: space.sm }}>
        <Label>Signed in with</Label>
        <Text style={styles.value}>{account ? PROVIDER_LABEL[account.provider] : 'Not signed in'}</Text>
        {account?.email && <Text style={styles.email}>{account.email}</Text>}
        {account?.demo && <Text style={styles.demo}>Demo account, kept on this phone only.</Text>}
      </Card>

      {account && !account.demo && (
        <Button title="Your photos" variant="secondary" onPress={() => router.push('/account/photos')} />
      )}
      <Button title="Sign out" variant="secondary" disabled={busy} onPress={confirmSignOut} />

      <View style={styles.danger}>
        <Label>Delete account</Label>
        <Body muted>
          Deletes your profile, photos, matches and messages. A pass you paid for isn’t refunded by deleting; refunds go
          through the App Store or Google Play.
        </Body>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={confirmDelete}
          hitSlop={8}
          style={({ pressed }) => pressed && { opacity: 0.6 }}
        >
          <Text style={styles.deleteText}>{busy ? 'Deleting…' : 'Delete my account'}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  value: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.navy },
  email: { fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  demo: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  danger: { gap: space.sm, marginTop: space.lg },
  deleteText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.terracotta },
});
