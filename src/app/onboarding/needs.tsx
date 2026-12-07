import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { MoveInDate } from '@/components/MoveInDate';
import { Body, Button, Chip, ChipGroup, Field, Heading, Progress, Screen, Section } from '@/components/ui';
import { AREAS, type Area, type Stay } from '@/features/matching/types';
import { useDraft } from '@/features/profile/draft';
import { useEditMode } from '@/features/profile/edit';
import { addWeeks } from '@/lib/dates';
import { space } from '@/theme';

const STAYS = [
  { value: 'under6', label: 'Under 6 months' },
  { value: '6to12', label: '6–12 months' },
  { value: 'over12', label: 'Over a year' },
] as const satisfies readonly { value: Stay; label: string }[];

const FLEX = [
  { value: '2', label: '2 weeks' },
  { value: '4', label: '1 month' },
  { value: '8', label: '2 months' },
] as const;

function toNumber(t: string): number {
  const n = parseInt(t.replace(/\D/g, ''), 10);
  return Number.isNaN(n) ? 0 : n;
}

export default function NeedsScreen() {
  const r = useDraft((s) => s.requirements);
  const setReq = useDraft((s) => s.setRequirements);
  const { editing, saving, save } = useEditMode();
  const [flex, setFlex] = useState<(typeof FLEX)[number]['value']>('4');

  const toggleArea = (a: Area) =>
    setReq({ areas: r.areas.includes(a) ? r.areas.filter((x) => x !== a) : [...r.areas, a] });

  const pickMonth = (value: string, weeks = flex) =>
    setReq({ moveInEarliest: value, moveInLatest: addWeeks(value, Number(weeks)) });

  const budgetOk = r.budgetMin > 0 && r.budgetMax >= r.budgetMin;
  const canContinue = budgetOk && r.moveInEarliest !== '';

  return (
    <Screen
      footer={
        editing ? (
          <Button title={saving ? 'Saving…' : 'Save changes'} disabled={!canContinue || saving} onPress={save} />
        ) : (
          <Button title="Continue" disabled={!canContinue} onPress={() => router.push('/onboarding/living')} />
        )
      }
    >
      {editing ? null : <Progress step={3} total={5} />}
      <Heading>What you need</Heading>
      <Body muted>These decide who you can match with, so be honest about your limits.</Body>

      <Section title="Monthly budget for your room (€)">
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ flex: 1 }}>
            <Field
              label="From"
              value={String(r.budgetMin || '')}
              onChangeText={(t) => setReq({ budgetMin: toNumber(t) })}
              keyboardType="number-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Up to"
              value={String(r.budgetMax || '')}
              onChangeText={(t) => setReq({ budgetMax: toNumber(t) })}
              keyboardType="number-pad"
            />
          </View>
        </View>
        {!budgetOk ? <Body muted>“Up to” must be at least “From”.</Body> : null}
      </Section>

      <Section title="Where you’d live">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          <Chip label="Anywhere" selected={r.areas.length === 0} onPress={() => setReq({ areas: [] })} />
          {AREAS.map((a) => (
            <Chip key={a} label={a} selected={r.areas.includes(a)} onPress={() => toggleArea(a)} />
          ))}
        </View>
      </Section>

      <MoveInDate title="Move in from" value={r.moveInEarliest} onChange={(v) => pickMonth(v)} />

      <Section title="How flexible is that date?">
        <ChipGroup
          options={FLEX}
          value={flex}
          onChange={(v) => {
            setFlex(v);
            if (r.moveInEarliest) pickMonth(r.moveInEarliest, v);
          }}
        />
      </Section>

      <Section title="How long you’ll stay">
        <ChipGroup options={STAYS} value={r.stay} onChange={(stay) => setReq({ stay })} />
      </Section>
    </Screen>
  );
}
