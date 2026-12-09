import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';

import { Body, Button, Chip, ChipGroup, Field, Heading, Progress, Screen, Section } from '@/components/ui';
import { AREAS } from '@/features/matching/types';
import { useDraft } from '@/features/profile/draft';
import { useEditMode } from '@/features/profile/edit';
import { saveMyProfile } from '@/features/profile/sync';
import { usePeople } from '@/features/people/store';
import { MoveInDate } from '@/components/MoveInDate';
import { space } from '@/theme';

const ROOMS = [
  { value: '1', label: '1 room' },
  { value: '2', label: '2 rooms' },
  { value: '3', label: '3 rooms' },
] as const;

const MIN_STAY = [
  { value: '3', label: '3 months' },
  { value: '6', label: '6 months' },
  { value: '12', label: '12 months' },
] as const;

const BILLS = [
  { value: 'yes', label: 'Bills included' },
  { value: 'no', label: 'Bills extra' },
] as const;

export default function HostScreen() {
  const h = useDraft((s) => s.host);
  const setHost = useDraft((s) => s.setHost);
  const { editing, saving, save } = useEditMode();
  // A seeker who found a flat (from Account): saves them as a host, then the Host pass.
  const switching = useLocalSearchParams<{ switch?: string }>().switch === '1';
  const [switchSaving, setSwitchSaving] = useState(false);
  const switched = useRef(false);
  useEffect(() => {
    if (!switching) return;
    useDraft.getState().set({ role: 'host' });
    return () => {
      // Left without saving: still looking for a room.
      if (!switched.current) useDraft.getState().set({ role: 'seeker' });
    };
  }, [switching]);

  const finishSwitch = async () => {
    setSwitchSaving(true);
    setHost({ declaredAt: new Date().toISOString() });
    try {
      await saveMyProfile();
    } catch (e) {
      Alert.alert('Not saved', e instanceof Error ? e.message : 'Try again.');
      setSwitchSaving(false);
      return;
    }
    switched.current = true;
    void usePeople.getState().refresh();
    router.replace('/host-pass');
  };
  // Already confirmed at sign-up when editing later.
  const [livesThere, setLivesThere] = useState(editing && !!h.declaredAt);
  const [landlordOk, setLandlordOk] = useState(editing && !!h.declaredAt);

  const canContinue =
    h.headline.trim().length > 0 && h.rentPerRoom > 0 && h.availableFrom !== '' && livesThere && landlordOk;

  return (
    <Screen
      footer={
        switching ? (
          <Button
            title={switchSaving ? 'Saving…' : 'Continue to the Host pass'}
            disabled={!canContinue || switchSaving}
            onPress={() => void finishSwitch()}
          />
        ) : editing ? (
          <Button
            title={saving ? 'Saving…' : 'Save changes'}
            disabled={!canContinue || saving}
            onPress={() => {
              setHost({ declaredAt: new Date().toISOString() });
              void save();
            }}
          />
        ) : (
          <Button
            title="Continue"
            disabled={!canContinue}
            onPress={() => {
              setHost({ declaredAt: new Date().toISOString() });
              router.push('/onboarding/living');
            }}
          />
        )
      }
    >
      {editing || switching ? null : <Progress step={3} total={5} />}
      <Heading>Your room</Heading>
      {switching ? (
        <Body muted>
          Found a flat with a room to fill? Add it here. Your profile and answers stay as they are, and people looking
          for a room start seeing you once the Host pass is active.
        </Body>
      ) : null}
      <Body muted>
        These facts appear on your profile. Photos of the flat are never on your profile: you share them in a chat once
        you match.
      </Body>

      <Field
        label="Your headline"
        placeholder="Room free in Gzira from 1 March: looking for a tidy non-smoker"
        value={h.headline}
        onChangeText={(headline) => setHost({ headline })}
        maxLength={120}
        multiline
        style={{ minHeight: 72, textAlignVertical: 'top' }}
      />

      <Section title="Area">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {AREAS.map((a) => (
            <Chip key={a} label={a} selected={h.area === a} onPress={() => setHost({ area: a })} />
          ))}
        </View>
      </Section>

      <Section title="Rooms free">
        <ChipGroup
          options={ROOMS}
          value={String(h.roomsFree) as '1'}
          onChange={(v) => setHost({ roomsFree: Number(v) })}
        />
      </Section>

      <Field
        label="Rent per room, per month (€)"
        value={String(h.rentPerRoom || '')}
        onChangeText={(t) => {
          const n = parseInt(t.replace(/\D/g, ''), 10);
          setHost({ rentPerRoom: Number.isNaN(n) ? 0 : n });
        }}
        keyboardType="number-pad"
      />
      <ChipGroup
        options={BILLS}
        value={h.billsIncluded ? 'yes' : 'no'}
        onChange={(v) => setHost({ billsIncluded: v === 'yes' })}
      />

      <MoveInDate
        title="Available from"
        value={h.availableFrom}
        onChange={(availableFrom) => setHost({ availableFrom })}
      />

      <Section title="Minimum stay">
        <ChipGroup
          options={MIN_STAY}
          value={String(h.minStayMonths) as '6'}
          onChange={(v) => setHost({ minStayMonths: Number(v) })}
        />
      </Section>

      <Section title="Please confirm">
        <View style={{ gap: space.sm }}>
          <Chip label="I live in this flat" selected={livesThere} onPress={() => setLivesThere(!livesThere)} />
          <Chip
            label="My landlord allows me to take in flatmates"
            selected={landlordOk}
            onPress={() => setLandlordOk(!landlordOk)}
          />
        </View>
        <Body muted>Landlords and agents who don’t live in the flat can’t be hosts.</Body>
      </Section>
    </Screen>
  );
}
