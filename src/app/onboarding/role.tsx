import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { Body, Button, Heading, Progress, Screen } from '@/components/ui';
import type { Role } from '@/features/matching/types';
import { useDraft } from '@/features/profile/draft';
import { colors, fonts, radius, space } from '@/theme';

const OPTIONS: { role: Role; title: string; text: string }[] = [
  {
    role: 'seeker',
    title: 'I’m looking for a flat with others',
    text: 'I don’t have a place yet and want to find one with people who suit me.',
  },
  {
    role: 'host',
    title: 'I have a room to fill',
    text: 'I live in a flat and I am looking for a flatmate to move in.',
  },
];

export default function RoleScreen() {
  const role = useDraft((s) => s.role);
  const set = useDraft((s) => s.set);

  return (
    <Screen footer={<Button title="Continue" onPress={() => router.push('/onboarding/about')} />}>
      <Progress step={1} total={5} />
      <Heading>Which describes you?</Heading>
      <Body muted>You can change this later, for example when your group finds a flat and still has a spare room.</Body>
      {OPTIONS.map((o) => {
        const selected = role === o.role;
        return (
          <Pressable
            key={o.role}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => set({ role: o.role })}
            style={[styles.option, selected && styles.selected]}
          >
            <Text style={[styles.title, selected && { color: colors.white }]}>{o.title}</Text>
            <Text style={[styles.text, selected && { color: colors.mist }]}>{o.text}</Text>
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
  },
  selected: { backgroundColor: colors.navy, borderColor: colors.navy },
  title: { fontFamily: fonts.display, fontSize: 21, color: colors.navy },
  text: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.muted },
});
