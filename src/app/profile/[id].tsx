import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { BlurredPhotoStrip, OpenPhotos } from '@/components/BlurredPhotos';
import { MusicSection } from '@/components/Music';
import { RoomieAction, RoomieTag } from '@/components/Roomie';
import { Badge, Body, Button, ButtonRow, Card, Heading, Screen, Section } from '@/components/ui';
import { useConnectionState, useShowInterest } from '@/features/matching/connections';
import { scorePair } from '@/features/matching/engine';
import { QUESTIONS } from '@/features/matching/questions';
import type { Answer, Profile, Stay } from '@/features/matching/types';
import { findPerson, usePerson } from '@/features/people/store';
import { draftToProfile, useDraft } from '@/features/profile/draft';
import { formatDate } from '@/lib/dates';
import { colors, DISPLAY_MAX_SCALE, fonts, radius, space } from '@/theme';

const STAY_LABEL: Record<Stay, string> = {
  under6: 'Under 6 months',
  '6to12': '6–12 months',
  over12: 'Over a year',
};

/** Five dots with your answer and theirs marked, so differences show at a glance. */
function CompareRow({
  title,
  left,
  right,
  mine,
  theirs,
  name,
}: {
  title: string;
  left: string;
  right: string;
  mine?: Answer;
  theirs?: Answer;
  name: string;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.compareTitle}>
        {title}
        {theirs?.importance === 'high' ? <Text style={styles.matters}> · matters a lot to {name}</Text> : null}
      </Text>
      <View style={styles.dots}>
        {[1, 2, 3, 4, 5].map((v) => {
          const isMine = mine?.value === v;
          const isTheirs = theirs?.value === v;
          return (
            <View
              key={v}
              style={[
                styles.dot,
                isTheirs && styles.dotTheirs,
                isMine && styles.dotMine,
                isMine && isTheirs && styles.dotBoth,
              ]}
            />
          );
        })}
      </View>
      <View style={styles.ends}>
        <Text style={styles.endText}>{left}</Text>
        <Text style={[styles.endText, { textAlign: 'right' }]}>{right}</Text>
      </View>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

function yesNo(v: boolean) {
  return v ? 'Yes' : 'No';
}

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const draft = useDraft();
  const viewer = useMemo(() => draftToProfile(draft), [draft]);
  const p: Profile | undefined = usePerson(id);
  const state = useConnectionState(id);
  const showInterest = useShowInterest((pid) => {
    const name = findPerson(pid)?.firstName;
    const hasPass = useDraft.getState().hasPass;
    Alert.alert(
      'It’s a match',
      hasPass
        ? `You and ${name} both said Interested. Their photos are open now.`
        : `You and ${name} both said Interested. Get the 3-month pass to see their photos and chat.`,
      hasPass
        ? undefined
        : [
            { text: 'Later', style: 'cancel' },
            { text: 'See the pass', onPress: () => router.push('/pass') },
          ],
    );
  });

  if (!p) {
    return (
      <Screen>
        <Body muted>This person is no longer available.</Body>
      </Screen>
    );
  }

  const { score, strengths, warnings } = scorePair(viewer, p);
  const h = p.host;
  const connected = state === 'connected';
  const r = p.requirements;
  const sharedInterests = new Set(viewer.interests);

  const footer = connected ? (
    <ButtonRow>
      <Button title="Message" onPress={() => router.push({ pathname: '/chat/[id]', params: { id: p.id } })} grow={2} />
      <Button
        title="Find an agent"
        variant="secondary"
        onPress={() =>
          Alert.alert(
            'Get help from an agent',
            `We’ll pass your details to a vetted agent who finds a flat for you and ${p.firstName}. Coming with the backend.`,
          )
        }
        grow={1.4}
      />
    </ButtonRow>
  ) : state === 'locked' ? (
    <Button title={`Get the pass to see ${p.firstName}`} onPress={() => router.push('/pass')} />
  ) : state === 'waiting' ? (
    <Body muted style={{ textAlign: 'center' }}>
      You’re interested. If {p.firstName} is too, you’ll be connected.
    </Body>
  ) : (
    <ButtonRow>
      <Button title="Skip" variant="quiet" onPress={() => router.back()} grow={1} />
      <Button title="Interested" onPress={() => showInterest(p.id)} grow={2} />
    </ButtonRow>
  );

  return (
    <Screen footer={footer}>
      <Stack.Screen options={{ title: p.firstName }} />

      {connected ? (
        <OpenPhotos hashes={p.photoHashes} />
      ) : (
        <BlurredPhotoStrip
          hashes={p.photoHashes}
          height={260}
          note={
            state === 'locked'
              ? `It’s a match. Get the pass to see ${p.firstName}`
              : state === 'waiting'
                ? `Photos open if ${p.firstName} says Interested too`
                : 'Photos open when you both say Interested'
          }
        />
      )}

      {connected ? (
        <View style={styles.connected}>
          <Text style={styles.connectedText}>You’re connected with {p.firstName}. Say hello and plan a viewing.</Text>
        </View>
      ) : null}

      <View style={styles.titleRow}>
        <View style={{ flex: 1, gap: 2 }}>
          <Heading>
            {p.firstName}, {p.age}
          </Heading>
          <Text style={styles.meta}>
            {p.occupation} · {p.nationality}
          </Text>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.score} maxFontSizeMultiplier={DISPLAY_MAX_SCALE}>
            {score}%
          </Text>
          <Text style={styles.scoreLabel}>match</Text>
        </View>
      </View>

      <View style={styles.badges}>
        {h ? <Badge label="Has a room" tone="terracotta" /> : null}
        {p.verified ? <Badge label="Verified" tone="good" /> : null}
        {p.referencesCount > 0 ? (
          <Badge label={`${p.referencesCount} reference${p.referencesCount > 1 ? 's' : ''}`} />
        ) : null}
        {p.hasVideoIntro ? <Badge label="Video intro" /> : null}
      </View>

      <RoomieTag p={p} />

      {p.bio ? <Body>{p.bio}</Body> : null}

      {p.hasVideoIntro ? (
        <Card style={styles.video}>
          <View style={styles.play}>
            <View style={styles.playTriangle} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.videoTitle}>{p.firstName}’s video intro</Text>
            <Text style={styles.meta}>Up to 60 seconds. Plays here once video upload is connected.</Text>
          </View>
        </Card>
      ) : null}

      {h ? (
        <Section title="The room">
          <Card style={{ gap: space.sm }}>
            <Text style={styles.headline}>“{h.headline}”</Text>
            <Fact label="Area" value={h.area} />
            <Fact
              label="Rent"
              value={`€${h.rentPerRoom} a month${h.billsIncluded ? ', bills included' : ', plus bills'}`}
            />
            <Fact label="Free from" value={formatDate(h.availableFrom)} />
            <Fact label="Rooms free" value={String(h.roomsFree)} />
            <Fact label="Minimum stay" value={`${h.minStayMonths} months`} />
            <BlurredPhotoStrip
              hashes={h.roomPhotoHashes ?? []}
              height={110}
              note={
                connected ? `${p.firstName} shares the flat in your chat` : 'The flat is shown in chat after a match'
              }
            />
          </Card>
        </Section>
      ) : p.roomie?.flat ? (
        <Section title={`${p.firstName} and ${p.roomie.roomieName}’s flat`}>
          <Card style={{ gap: space.sm }}>
            <Fact label="Area" value={p.roomie.flat.area} />
            <Fact
              label="Rent"
              value={`€${p.roomie.flat.rent} a month${p.roomie.flat.billsIncluded ? ', bills included' : ', plus bills'}`}
            />
            <Fact label="Room free from" value={formatDate(p.roomie.flat.availableFrom)} />
            <Fact label="You’d live with" value={`${p.firstName} and ${p.roomie.roomieName}`} />
          </Card>
        </Section>
      ) : (
        <Section title="What they’re looking for">
          <Card style={{ gap: space.sm }}>
            <Fact label="Budget" value={`€${r.budgetMin}–${r.budgetMax} a month`} />
            <Fact label="Areas" value={r.areas.length ? r.areas.join(', ') : 'Anywhere'} />
            <Fact label="Move in" value={`${formatDate(r.moveInEarliest)} to ${formatDate(r.moveInLatest)}`} />
            <Fact label="Staying" value={STAY_LABEL[r.stay]} />
          </Card>
        </Section>
      )}

      {viewer.role === 'seeker' && p.role === 'seeker' && (state === 'connected' || state === 'locked') ? (
        <RoomieAction p={p} />
      ) : null}

      <Section title="Living together">
        <Card style={{ gap: space.sm }}>
          <Fact label="Smokes" value={yesNo(r.smoker)} />
          <Fact label="Has a pet" value={yesNo(r.hasPet)} />
          <Fact
            label="Lives with"
            value={r.genderPref === 'mixed' ? 'Anyone' : r.genderPref === 'women' ? 'Women only' : 'Men only'}
          />
        </Card>
      </Section>

      {strengths.length || warnings.length ? (
        <Section title="Why you match">
          <View style={{ gap: 4 }}>
            {strengths.map((s) => (
              <Text key={s} style={styles.strength}>
                ✓ {s}
              </Text>
            ))}
            {warnings.map((w) => (
              <Text key={w} style={styles.warning}>
                ! {w}
              </Text>
            ))}
          </View>
        </Section>
      ) : null}

      <Section title="How you compare">
        <View style={styles.legend}>
          <View style={[styles.dot, styles.dotMine, styles.legendDot]} />
          <Text style={styles.endText}>You</Text>
          <View style={[styles.dot, styles.dotTheirs, styles.legendDot]} />
          <Text style={styles.endText}>{p.firstName}</Text>
        </View>
        <Card style={{ gap: space.lg }}>
          {QUESTIONS.map((q) => (
            <CompareRow
              key={q.id}
              title={q.title}
              left={q.left}
              right={q.right}
              mine={viewer.answers[q.id]}
              theirs={p.answers[q.id]}
              name={p.firstName}
            />
          ))}
        </Card>
      </Section>

      {p.interests.length ? (
        <Section title="Interests">
          <View style={styles.badges}>
            {p.interests.map((t) => (
              <View key={t} style={[styles.tag, sharedInterests.has(t) && styles.tagShared]}>
                <Text style={[styles.tagText, sharedInterests.has(t) && styles.tagTextShared]}>
                  {sharedInterests.has(t) ? `✓ ${t}` : t}
                </Text>
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      <MusicSection
        name={p.firstName}
        anthem={p.anthem}
        artists={p.topArtists ?? []}
        sharedArtistIds={new Set((viewer.topArtists ?? []).map((a) => a.id))}
      />

      {p.referencesCount > 0 ? (
        <Section title="References">
          <Card style={{ gap: space.xs }}>
            <Text style={styles.videoTitle}>
              {p.referencesCount} confirmed reference
              {p.referencesCount > 1 ? 's' : ''} from a previous landlord or flatmate
            </Text>
            <Text style={styles.meta}>
              {connected
                ? 'References show here once the backend is connected.'
                : 'You can read them once you’re connected.'}
            </Text>
          </Card>
        </Section>
      ) : null}
    </Screen>
  );
}

const DOT = 22;

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  meta: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.muted,
  },
  score: { fontFamily: fonts.display, fontSize: 30, color: colors.terracotta },
  scoreLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  connected: {
    backgroundColor: colors.good,
    borderRadius: radius.md,
    padding: space.md,
  },
  connectedText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    lineHeight: 21,
    color: colors.white,
  },
  headline: {
    fontFamily: fonts.bodyMedium,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  fact: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.md,
  },
  factLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  factValue: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink,
    flexShrink: 1,
    textAlign: 'right',
  },
  video: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  play: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playTriangle: {
    marginLeft: 4,
    width: 0,
    height: 0,
    borderTopWidth: 9,
    borderBottomWidth: 9,
    borderLeftWidth: 15,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: colors.peach,
  },
  videoTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.navy,
  },
  strength: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.good,
  },
  warning: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.terracottaDark,
  },
  compareTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.navy,
  },
  matters: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.terracottaDark,
  },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    borderColor: colors.line,
  },
  dotTheirs: { backgroundColor: colors.navy, borderColor: colors.navy },
  dotMine: { borderColor: colors.terracotta, borderWidth: 4 },
  dotBoth: { backgroundColor: colors.terracotta, borderColor: colors.navy },
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.md,
  },
  endText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.muted,
    flexShrink: 1,
  },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 14, height: 14, marginLeft: 6 },
  tag: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  tagShared: { backgroundColor: colors.navy, borderColor: colors.navy },
  tagText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.navy },
  tagTextShared: { color: colors.white },
});
