import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Body, Heading, Screen } from '@/components/ui';
import { AuthPanel } from '@/features/auth/AuthPanel';
import { finishOnboarding } from '@/features/profile/finish';
import { openLegal } from '@/lib/legal';
import { colors, fonts } from '@/theme';

// Comes after the sign-up questions, so people see what they're signing up for first.
export default function CreateAccount() {
  return (
    <Screen>
      <Heading>Save your profile</Heading>
      <Body muted>
        Create an account so your matches and messages are kept, and so you can sign in again on another phone.
      </Body>
      <AuthPanel mode="create" onSignedIn={finishOnboarding} />
      <Pressable accessibilityRole="link" onPress={() => router.push('/sign-in')} hitSlop={8}>
        <Text style={styles.link}>I already have an account</Text>
      </Pressable>
      <Text style={styles.small}>
        By creating an account you agree to the{' '}
        <Text accessibilityRole="link" style={styles.inline} onPress={() => openLegal('terms')}>
          terms of use
        </Text>{' '}
        and{' '}
        <Text accessibilityRole="link" style={styles.inline} onPress={() => openLegal('privacy')}>
          privacy policy
        </Text>
        . We never show your email or surname to other people.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.navy, textAlign: 'center' },
  inline: { fontFamily: fonts.bodySemiBold, color: colors.navy, textDecorationLine: 'underline' },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: colors.muted, textAlign: 'center' },
});
