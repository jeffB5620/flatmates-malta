import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Heading, Screen } from '@/components/ui';
import { AuthPanel } from '@/features/auth/AuthPanel';
import { afterSignIn } from '@/features/profile/finish';
import { colors, fonts } from '@/theme';

export default function SignIn() {
  return (
    <Screen>
      <Heading>Welcome back</Heading>
      <AuthPanel mode="signIn" onSignedIn={afterSignIn} />
      <Pressable accessibilityRole="link" onPress={() => router.push('/account/reset')} hitSlop={8}>
        <Text style={styles.link}>Forgotten your password?</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.navy, textAlign: 'center' },
});
