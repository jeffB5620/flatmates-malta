import { router } from 'expo-router';
import { useState } from 'react';

import { Body, Button, ChipGroup, Field, Heading, Progress, Screen, Section } from '@/components/ui';
import type { Gender } from '@/features/matching/types';
import { useDraft } from '@/features/profile/draft';
import { useEditMode } from '@/features/profile/edit';
import { ageFrom, birthDateToInput, formatBirthDateInput, parseBirthDate } from '@/lib/dates';

const GENDERS = [
  { value: 'woman', label: 'Woman' },
  { value: 'man', label: 'Man' },
  { value: 'nonbinary', label: 'Non-binary' },
] as const satisfies readonly { value: Gender; label: string }[];

export default function AboutScreen() {
  const d = useDraft();
  const { editing, saving, save } = useEditMode();
  // What's typed stays as typed; the draft holds the ISO date once it's a real one.
  const [dobText, setDobText] = useState(birthDateToInput(d.birthDate));
  const age = d.birthDate ? ageFrom(d.birthDate) : null;
  const ageOk = age !== null && age >= 18 && age <= 99;
  const dobComplete = dobText.replace(/\D/g, '').length === 8;
  const canContinue = d.firstName.trim().length > 0 && ageOk && d.gender !== null;

  return (
    <Screen
      footer={
        editing ? (
          <Button title={saving ? 'Saving…' : 'Save changes'} disabled={!canContinue || saving} onPress={save} />
        ) : (
          <Button
            title="Continue"
            disabled={!canContinue}
            onPress={() => router.push(d.role === 'host' ? '/onboarding/host' : '/onboarding/needs')}
          />
        )
      }
    >
      {editing ? null : <Progress step={2} total={5} />}
      <Heading>About you</Heading>
      <Body muted>Only your first name is shown to other people.</Body>
      <Field
        label="First name"
        value={d.firstName}
        onChangeText={(firstName) => d.set({ firstName })}
        autoComplete="given-name"
      />
      <Field
        label="Date of birth"
        placeholder="DD / MM / YYYY"
        value={dobText}
        onChangeText={(t) => {
          const formatted = formatBirthDateInput(t);
          setDobText(formatted);
          d.set({ birthDate: parseBirthDate(formatted) });
        }}
        keyboardType="number-pad"
        autoComplete="birthdate-full"
        textContentType="birthdate"
      />
      {dobComplete && !d.birthDate ? <Body muted>That date doesn’t exist. Check the day and month.</Body> : null}
      {age !== null && age < 18 ? <Body muted>You need to be 18 or over to use the app.</Body> : null}
      {age !== null && age >= 18 ? <Body muted>Other people see your age ({age}), not your birthday.</Body> : null}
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
