import { router } from 'expo-router';

import { Body, Button, ChipGroup, Field, Heading, Progress, Screen, Section } from '@/components/ui';
import type { Gender } from '@/features/matching/types';
import { useDraft } from '@/features/profile/draft';

const GENDERS = [
  { value: 'woman', label: 'Woman' },
  { value: 'man', label: 'Man' },
  { value: 'nonbinary', label: 'Non-binary' },
] as const satisfies readonly { value: Gender; label: string }[];

export default function AboutScreen() {
  const d = useDraft();
  const ageOk = d.age !== null && d.age >= 18 && d.age <= 99;
  const canContinue = d.firstName.trim().length > 0 && ageOk && d.gender !== null;

  return (
    <Screen
      footer={
        <Button
          title="Continue"
          disabled={!canContinue}
          onPress={() => router.push(d.role === 'host' ? '/onboarding/host' : '/onboarding/needs')}
        />
      }
    >
      <Progress step={2} total={5} />
      <Heading>About you</Heading>
      <Body muted>Only your first name is shown to other people.</Body>
      <Field label="First name" value={d.firstName} onChangeText={(firstName) => d.set({ firstName })} autoComplete="given-name" />
      <Field
        label="Age"
        value={d.age === null ? '' : String(d.age)}
        onChangeText={(t) => {
          const n = parseInt(t.replace(/\D/g, ''), 10);
          d.set({ age: Number.isNaN(n) ? null : n });
        }}
        keyboardType="number-pad"
        maxLength={2}
      />
      {d.age !== null && d.age < 18 ? <Body muted>You need to be 18 or over to use the app.</Body> : null}
      <Section title="Gender">
        <ChipGroup options={GENDERS} value={d.gender ?? undefined} onChange={(gender) => d.set({ gender })} />
      </Section>
      <Field
        label="What you do"
        placeholder="e.g. Product manager, iGaming"
        value={d.occupation}
        onChangeText={(occupation) => d.set({ occupation })}
        maxLength={80}
      />
      <Field label="Nationality" value={d.nationality} onChangeText={(nationality) => d.set({ nationality })} />
      <Field
        label="A little about you"
        placeholder="What should a future flatmate know?"
        value={d.bio}
        onChangeText={(bio) => d.set({ bio })}
        maxLength={300}
        multiline
        style={{ minHeight: 96, textAlignVertical: 'top' }}
      />
    </Screen>
  );
}
