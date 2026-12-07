import { Redirect, router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { useDraft } from '@/features/profile/draft';
import { colors, fonts, space } from '@/theme';

export default function Welcome() {
  const onboarded = useDraft((s) => s.onboarded);
  const focused = useIsFocused();
  if (onboarded) return <Redirect href="/matches" />;

  return (
    <SafeAreaView style={styles.screen}>
      {focused && <StatusBar style="light" />}
      <View style={styles.top}>
        <Text style={styles.kicker}>Moving to Malta?</Text>
        <Text style={styles.title}>Find flatmates you’ll actually get on with.</Text>
        <Text style={styles.body}>
          Tell us your budget, where you want to live and how you like to live. We’ll show you the people who fit, and
          the people who already have a room.
        </Text>
      </View>
      <View style={styles.bottom}>
        <Button title="Get started" onPress={() => router.push('/onboarding/role')} />
        <Text style={styles.small}>Free to sign up and see who fits you.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.navy, padding: space.lg, justifyContent: 'space-between' },
  top: { marginTop: space.xxl, gap: space.md },
  kicker: { fontFamily: fonts.bodySemiBold, fontSize: 14, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.peach },
  title: { fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: colors.white },
  body: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25, color: colors.mist },
  bottom: { gap: space.md, paddingBottom: space.md },
  small: { fontFamily: fonts.body, fontSize: 14, color: colors.mist, textAlign: 'center' },
});
