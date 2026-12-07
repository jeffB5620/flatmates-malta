import { router } from 'expo-router';

import { Body, Button, ChipGroup, Heading, Progress, Screen, Section } from '@/components/ui';
import type { GenderPref } from '@/features/matching/types';
import { useDraft } from '@/features/profile/draft';
import { useEditMode } from '@/features/profile/edit';

const GENDER_PREF = [
  { value: 'mixed', label: 'Mixed is fine' },
  { value: 'women', label: 'Women only' },
  { value: 'men', label: 'Men only' },
] as const satisfies readonly { value: GenderPref; label: string }[];

const YES_NO = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
] as const;

const yn = (b: boolean) => (b ? 'yes' : 'no');

export default function LivingScreen() {
  const r = useDraft((s) => s.requirements);
  const setReq = useDraft((s) => s.setRequirements);
  const { editing, saving, save } = useEditMode();

  return (
    <Screen
      footer={
        editing ? (
          <Button title={saving ? 'Saving…' : 'Save changes'} disabled={saving} onPress={save} />
        ) : (
          <Button title="Continue" onPress={() => router.push('/onboarding/lifestyle')} />
        )
      }
    >
      {editing ? null : <Progress step={4} total={5} />}
      <Heading>Living together</Heading>
      <Body muted>Dealbreakers work both ways: you only see people who are fine with you too.</Body>

      <Section title="Who you’d live with">
        <ChipGroup options={GENDER_PREF} value={r.genderPref} onChange={(genderPref) => setReq({ genderPref })} />
      </Section>
      <Section title="Do you smoke?">
        <ChipGroup options={YES_NO} value={yn(r.smoker)} onChange={(v) => setReq({ smoker: v === 'yes' })} />
      </Section>
      <Section title="Okay living with a smoker?">
        <ChipGroup
          options={YES_NO}
          value={yn(r.okWithSmokers)}
          onChange={(v) => setReq({ okWithSmokers: v === 'yes' })}
        />
      </Section>
      <Section title="Do you have a pet?">
        <ChipGroup options={YES_NO} value={yn(r.hasPet)} onChange={(v) => setReq({ hasPet: v === 'yes' })} />
      </Section>
      <Section title="Okay living with a pet?">
        <ChipGroup options={YES_NO} value={yn(r.okWithPets)} onChange={(v) => setReq({ okWithPets: v === 'yes' })} />
      </Section>
    </Screen>
  );
}
