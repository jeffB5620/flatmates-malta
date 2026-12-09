import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { MoveInDate } from '@/components/MoveInDate';
import { Body, Button, ButtonRow, Card, Chip, ChipGroup, Field, Heading, Screen, Section } from '@/components/ui';
import { AREAS, type Area, type RoomieLink, type RoomiePlan } from '@/features/matching/types';
import { usePeople } from '@/features/people/store';
import { removeRoomie, respondToRoomie, setRoomiePlan, useMyRoomies } from '@/features/roomies/actions';
import { colors, fonts, space } from '@/theme';

const PLANS = [
  { value: 'find_flat', label: 'Find a flat together' },
  { value: 'have_flat', label: 'We have a flat' },
] as const satisfies readonly { value: RoomiePlan; label: string }[];

const BILLS = [
  { value: 'yes', label: 'Bills included' },
  { value: 'no', label: 'Plus bills' },
] as const;

const openProfile = (id: string) => router.push({ pathname: '/profile/[id]', params: { id } });

/** Requests sent to you and by you, when you don't have a roomie yet. */
function Requests() {
  const mine = useMyRoomies();
  const people = usePeople((s) => s.people);
  const name = (id: string) => people.find((p) => p.id === id)?.firstName ?? 'Someone';

  return (
    <>
      <Heading>Your roomie</Heading>
      <Body muted>
        Two of you looking together? Link up as roomies: you show on each other’s profiles and find a third person
        together, either to look for a flat with or to fill a room in the flat you already have. It’s free.
      </Body>
      <Body muted>To ask someone, open the profile of a person you matched with and tap Add as your roomie.</Body>

      {mine.incoming.length ? (
        <Section title="Requests for you">
          {mine.incoming.map((r) => (
            <Card key={r.linkId} style={{ gap: space.sm }}>
              <Text style={styles.title}>{name(r.fromId)} asked you to be roomies</Text>
              <Button title={`See ${name(r.fromId)}’s profile`} variant="quiet" onPress={() => openProfile(r.fromId)} />
              <ButtonRow>
                <Button
                  title="Decline"
                  variant="quiet"
                  onPress={() => void respondToRoomie(r.linkId, false)}
                  grow={1}
                />
                <Button title="Accept" onPress={() => void respondToRoomie(r.linkId, true)} grow={2} />
              </ButtonRow>
            </Card>
          ))}
        </Section>
      ) : null}

      {mine.outgoing.length ? (
        <Section title="Waiting for an answer">
          {mine.outgoing.map((r) => (
            <Card key={r.linkId} style={{ gap: space.sm }}>
              <Text style={styles.title}>You asked {name(r.toId)}</Text>
              <Button title="Cancel request" variant="quiet" onPress={() => void removeRoomie(r.linkId)} />
            </Card>
          ))}
        </Section>
      ) : null}
    </>
  );
}

export default function RoomieScreen() {
  const link = useMyRoomies().link;
  if (!link) {
    return (
      <Screen>
        <Requests />
      </Screen>
    );
  }
  // A fresh form whenever the link changes (for example, your roomie edited it on their phone).
  return <RoomieForm key={`${link.linkId}:${link.plan}:${JSON.stringify(link.flat ?? null)}`} link={link} />;
}

function RoomieForm({ link }: { link: RoomieLink }) {
  const [plan, setPlan] = useState<RoomiePlan>(link.plan);
  const [area, setArea] = useState<Area | ''>(link.flat?.area ?? '');
  const [rent, setRent] = useState(link.flat?.rent ?? 0);
  const [bills, setBills] = useState(link.flat?.billsIncluded ?? false);
  const [from, setFrom] = useState(link.flat?.availableFrom ?? '');
  const [saving, setSaving] = useState(false);

  const flatReady = plan === 'find_flat' || (area !== '' && rent > 0 && from !== '');
  const save = async () => {
    setSaving(true);
    const ok = await setRoomiePlan(
      plan,
      plan === 'have_flat' && area ? { area, rent, billsIncluded: bills, availableFrom: from } : undefined,
    );
    setSaving(false);
    if (ok) router.back();
  };
  const unlink = () =>
    Alert.alert(`Unlink from ${link.roomieName}?`, 'You’ll both go back to looking on your own.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Unlink',
        style: 'destructive',
        onPress: () => void removeRoomie(link.linkId).then((ok) => ok && router.back()),
      },
    ]);

  return (
    <Screen
      footer={
        <Button title={saving ? 'Saving…' : 'Save'} disabled={!flatReady || saving} onPress={() => void save()} />
      }
    >
      <Heading>You and {link.roomieName}</Heading>
      <Body muted>
        You’re roomies: you show on each other’s profiles, and your matches are people who fit you both. Either of you
        can change this.
      </Body>
      <Button title={`See ${link.roomieName}’s profile`} variant="quiet" onPress={() => openProfile(link.roomieId)} />

      <Section title="What are you looking for?">
        <ChipGroup options={PLANS} value={plan} onChange={setPlan} />
        <Body muted>
          {plan === 'find_flat'
            ? 'A third person to find a flat with. Hosts with two or more free rooms see you too.'
            : 'A third person for the free room in your flat. People looking for a room see it, with the two of you.'}
        </Body>
      </Section>

      {plan === 'have_flat' ? (
        <>
          <Section title="Area">
            <View style={styles.wrap}>
              {AREAS.map((a) => (
                <Chip key={a} label={a} selected={area === a} onPress={() => setArea(a)} />
              ))}
            </View>
          </Section>
          <Field
            label="Rent for the free room, per month (€)"
            value={String(rent || '')}
            onChangeText={(t) => {
              const n = parseInt(t.replace(/\D/g, ''), 10);
              setRent(Number.isNaN(n) ? 0 : n);
            }}
            keyboardType="number-pad"
          />
          <ChipGroup options={BILLS} value={bills ? 'yes' : 'no'} onChange={(v) => setBills(v === 'yes')} />
          <MoveInDate title="Room free from" value={from} onChange={setFrom} />
        </>
      ) : null}

      <Section title="Unlink">
        <Button title={`Unlink from ${link.roomieName}`} variant="quiet" onPress={unlink} />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.navy },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
