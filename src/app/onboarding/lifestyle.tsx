import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Body, Button, Card, Chip, ChipGroup, Heading, Progress, Screen, Section } from '@/components/ui';
import { INTEREST_GROUPS, MAX_INTERESTS, QUESTIONS, type Question } from '@/features/matching/questions';
import type { Answer, Importance } from '@/features/matching/types';
import { useAuth } from '@/features/auth/store';
import { useDraft } from '@/features/profile/draft';
import { useEditMode } from '@/features/profile/edit';
import { finishOnboarding } from '@/features/profile/finish';
import { colors, fonts, space } from '@/theme';

const IMPORTANCE = [
  { value: 'low', label: 'Don’t mind' },
  { value: 'medium', label: 'Matters' },
  { value: 'high', label: 'Really matters' },
] as const satisfies readonly { value: Importance; label: string }[];

const STEPS = [1, 2, 3, 4, 5] as const;

function QuestionCard({ q }: { q: Question }) {
  const answer = useDraft((s) => s.answers[q.id]);
  const setAnswer = useDraft((s) => s.setAnswer);
  const importance = answer?.importance ?? 'medium';

  return (
    <Card>
      <Text style={styles.qTitle}>{q.title}</Text>
      <View style={styles.scale} accessibilityRole="radiogroup" accessibilityLabel={q.title}>
        {STEPS.map((v) => {
          const selected = answer?.value === v;
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={v === 1 ? q.left : v === 5 ? q.right : `${v} of 5`}
              hitSlop={6}
              onPress={() => setAnswer(q.id, { value: v, importance } as Answer)}
              style={[styles.dot, selected && styles.dotSelected]}
            />
          );
        })}
      </View>
      <View style={styles.ends}>
        <Text style={[styles.end, { textAlign: 'left' }]}>{q.left}</Text>
        <Text style={[styles.end, { textAlign: 'right' }]}>{q.right}</Text>
      </View>
      {answer ? (
        <ChipGroup
          options={IMPORTANCE}
          value={importance}
          onChange={(imp) => setAnswer(q.id, { ...answer, importance: imp })}
        />
      ) : null}
    </Card>
  );
}

export default function LifestyleScreen() {
  const answers = useDraft((s) => s.answers);
  const interests = useDraft((s) => s.interests);
  const toggleInterest = useDraft((s) => s.toggleInterest);
  const isUnpaidHost = useDraft((s) => s.role === 'host' && !s.host.hasHostPass);
  const signedIn = useAuth((s) => s.account !== null);
  const { editing, saving, save } = useEditMode();
  const answered = QUESTIONS.filter((q) => answers[q.id]).length;
  const done = answered === QUESTIONS.length;

  return (
    <Screen
      footer={
        editing ? (
          <Button title={saving ? 'Saving…' : 'Save changes'} disabled={!done || saving} onPress={save} />
        ) : (
          <Button
            title={
              done
                ? isUnpaidHost
                  ? 'Publish my room'
                  : 'See my matches'
                : `${answered} of ${QUESTIONS.length} answered`
            }
            disabled={!done}
            onPress={() => {
              // Next: an account to save the profile to, then (for hosts) the host pass.
              if (!signedIn) {
                router.push('/account/create');
                return;
              }
              void finishOnboarding();
            }}
          />
        )
      }
    >
      {editing ? null : <Progress step={5} total={5} />}
      <Heading>How you live</Heading>
      <Body muted>
        Pick the dot closest to you, then say how much it matters. Big differences on things that really matter show up
        as warnings on your matches.
      </Body>
      {QUESTIONS.map((q) => (
        <QuestionCard key={q.id} q={q} />
      ))}
      <Section title="Interests (optional)">
        <Body muted>
          Pick up to {MAX_INTERESTS} so people can see what you’re into. {interests.length} of {MAX_INTERESTS} picked.
        </Body>
        {INTEREST_GROUPS.map((g) => (
          <View key={g.title} style={{ gap: space.sm }}>
            <Text style={styles.groupTitle}>{g.title}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {g.tags.map((i) => {
                const selected = interests.includes(i);
                return (
                  <Chip
                    key={i}
                    label={i}
                    selected={selected}
                    disabled={!selected && interests.length >= MAX_INTERESTS}
                    onPress={() => toggleInterest(i)}
                  />
                );
              })}
            </View>
          </View>
        ))}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  qTitle: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.navy },
  groupTitle: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: colors.navy, marginTop: space.sm },
  scale: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.xs,
    paddingVertical: space.sm,
  },
  dot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  dotSelected: { backgroundColor: colors.terracotta, borderColor: colors.terracotta },
  ends: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  end: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.muted },
});
