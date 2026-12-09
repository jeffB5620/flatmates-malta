import { router, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { MoveInDate } from '@/components/MoveInDate';
import { Body, Button, ButtonRow, Card, Chip, ChipGroup, Field, Heading, Screen, Section } from '@/components/ui';
import { useMatchedIds } from '@/features/matching/connections';
import { AREAS, type Area, type RoomieLink, type RoomiePlan } from '@/features/matching/types';
import { usePeople } from '@/features/people/store';
import {
  removeRoomie,
  requestRoomie,
  respondToRoomie,
  setRoomiePlan,
  useMyRoomies,
  useRefreshRoomiesOnFocus,
} from '@/features/roomies/actions';
import { roomieCandidates } from '@/features/roomies/links';
import { colors, fonts, space } from '@/theme';

const PLANS = [
  { value: 'find_flat', label: 'Find a flat together' },
  { value: 'have_flat', label: 'We have a flat' },
] as const satisfies readonly { value: RoomiePlan; label: string }[];

const BEDROOMS = ['2', '3', '4', '5', '6'].map((n) => ({ value: n, label: n }));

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
  const matched = useMatchedIds();
  const candidates = roomieCandidates(people, [...matched.open, ...matched.locked], mine);
  const ask = (id: string, firstName: string) =>
    Alert.alert(`Ask ${firstName} to be your roomie?`, 'They can accept or decline. Either of you can unlink later.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send request', onPress: () => void requestRoomie(id) },
    ]);

  return (
    <>
      <Heading>Your roomie</Heading>
      <Body muted>
        Two of you looking together? Link up as roomies: you show on each other’s profiles and find a third person
        together, either to look for a flat with or to fill a room in the flat you already have. It’s free.
      </Body>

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

      <Section title="People you matched with">
        {candidates.length ? (
          candidates.map((p) => (
            <Card key={p.id} style={{ gap: space.sm }}>
              <Text style={styles.title}>{p.firstName}</Text>
              <ButtonRow>
                <Button title="See profile" variant="quiet" onPress={() => openProfile(p.id)} grow={1} />
                <Button title="Ask to be roomies" variant="secondary" onPress={() => ask(p.id, p.firstName)} grow={2} />
              </ButtonRow>
            </Card>
          ))
        ) : (
          <Body muted>
            Once you match with someone else looking for a room, they show here and you can ask them to be your roomie.
          </Body>
        )}
      </Section>
    </>
  );
}

export default function RoomieScreen() {
  useRefreshRoomiesOnFocus();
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
  const [notes, setNotes] = useState(link.flat?.notes ?? '');
  const [bedrooms, setBedrooms] = useState(String(link.flat?.bedrooms ?? 3));
  const [saving, setSaving] = useState(false);

  const missing =
    plan === 'have_flat'
      ? [
          area === '' && 'the area',
          rent <= 0 && 'the rent for the free room',
          from === '' && 'the month the room is free (under “Room free from”)',
        ].filter((m): m is string => !!m)
      : [];
  // Leaving with unsaved changes asks first: going Back used to drop everything typed here.
  const snapshot = JSON.stringify([plan, area, rent, bills, from, notes.trim(), bedrooms]);
  const [initial] = useState(snapshot);
  const dirty = useRef(false);

  const save = async (): Promise<boolean> => {
    // Say what's missing instead of a grey button nobody can explain.
    if (missing.length) {
      Alert.alert('A little more to add', `Please add ${missing.join(', ')}.`);
      return false;
    }
    setSaving(true);
    const ok = await setRoomiePlan(
      plan,
      plan === 'have_flat' && area
        ? { area, rent, billsIncluded: bills, availableFrom: from, notes: notes.trim(), bedrooms: Number(bedrooms) }
        : undefined,
    );
    setSaving(false);
    if (ok) dirty.current = false;
    return ok;
  };
  const saveRef = useRef(save);
  const changed = snapshot !== initial;
  useEffect(() => {
    dirty.current = changed;
    saveRef.current = save;
  });

  const navigation = useNavigation();
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e) => {
        if (!dirty.current) return;
        e.preventDefault();
        Alert.alert('Save your changes?', 'You changed the details of your flat here.', [
          { text: 'Keep editing', style: 'cancel' },
          { text: 'Don’t save', style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
          {
            text: 'Save',
            onPress: () => void saveRef.current().then((ok) => ok && navigation.dispatch(e.data.action)),
          },
        ]);
      }),
    [navigation],
  );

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
        <Button
          title={saving ? 'Saving…' : 'Save'}
          disabled={saving}
          onPress={() => void save().then((ok) => ok && router.back())}
        />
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
          <Section title="Bedrooms in the flat">
            <ChipGroup options={BEDROOMS} value={bedrooms} onChange={setBedrooms} />
          </Section>
          <Field
            label="About the flat and the free room"
            value={notes}
            onChangeText={(t) => setNotes(t.slice(0, 500))}
            placeholder="A double room with a desk and a big window. Shared kitchen and a balcony."
            multiline
            style={{ minHeight: 96, textAlignVertical: 'top' }}
          />
          <Section title="Photos">
            <Body muted>
              Photos aren’t on your profiles. They go into a chat when either of you sends the flat there with the +
              button.
            </Body>
            <Button
              title="Photos of the flat"
              variant="secondary"
              onPress={() => router.push('/account/flat-photos')}
            />
          </Section>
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
