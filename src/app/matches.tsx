import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlurredAvatar, BlurredPhotoStrip } from '@/components/BlurredPhotos';
import { Badge, Body, Button, ButtonRow, Card } from '@/components/ui';
import { useAuth } from '@/features/auth/store';
import { groupThreadId } from '@/features/chat/groups';
import { useGroups } from '@/features/chat/remote';
import { threadOf, unreadCount, useChat } from '@/features/chat/store';
import { useConnectionState, useMatchedIds, useShowInterest } from '@/features/matching/connections';
import { rankMatches } from '@/features/matching/engine';
import type { Match } from '@/features/matching/types';
import { findPerson, usePeople } from '@/features/people/store';
import { useMyRoomies } from '@/features/roomies/actions';
import { draftToProfile, useDraft } from '@/features/profile/draft';
import { formatDate } from '@/lib/dates';
import { isBackendConfigured } from '@/lib/supabase';
import { colors, DISPLAY_MAX_SCALE, fonts, HEADER_MAX_SCALE, radius, space } from '@/theme';

function MatchCard({ m, onInterested, onSkip }: { m: Match; onInterested: () => void; onSkip: () => void }) {
  const p = m.profile;
  const h = p.host;
  const state = useConnectionState(p.id);
  const interested = state !== 'none';
  const open = () => router.push({ pathname: '/profile/[id]', params: { id: p.id } });
  return (
    <Pressable onPress={open} accessibilityRole="button" accessibilityHint={`Opens ${p.firstName}’s profile`}>
      <Card style={{ gap: space.md }}>
        <View style={styles.header}>
          <BlurredAvatar hash={p.photoHashes[0]} initial={p.firstName.slice(0, 1)} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.name} maxFontSizeMultiplier={DISPLAY_MAX_SCALE}>
              {p.firstName}, {p.age}
            </Text>
            <Text style={styles.meta}>{p.occupation}</Text>
            <Text style={styles.meta}>{p.nationality}</Text>
          </View>
          <View style={styles.score} accessibilityLabel={`${m.score} percent match`}>
            <Text style={styles.scoreNumber} maxFontSizeMultiplier={DISPLAY_MAX_SCALE}>
              {m.score}%
            </Text>
            <Text style={styles.scoreLabel}>match</Text>
          </View>
        </View>

        {state === 'connected' || state === 'locked' ? (
          <View style={styles.connected}>
            <Text style={styles.connectedText}>
              {state === 'connected'
                ? `It’s a match. Tap to see ${p.firstName}’s photos and full profile.`
                : `It’s a match! ${p.firstName} said Interested too. Get the pass to see them.`}
            </Text>
          </View>
        ) : null}

        <BlurredPhotoStrip
          hashes={state === 'connected' ? [] : p.photoHashes}
          note={
            state === 'locked'
              ? `Get the pass to see ${p.firstName}`
              : interested
                ? `Photos open if ${p.firstName} says Interested too`
                : 'Photos open when you both say Interested'
          }
        />

        <View style={styles.badges}>
          {h || p.roomie?.flat ? <Badge label="Has a room" tone="terracotta" /> : null}
          {p.roomie ? <Badge label={`+ roomie ${p.roomie.roomieName}`} /> : null}
          {p.verified ? <Badge label="Verified" tone="good" /> : null}
          {p.referencesCount > 0 ? (
            <Badge label={`${p.referencesCount} reference${p.referencesCount > 1 ? 's' : ''}`} />
          ) : null}
          {p.hasVideoIntro ? <Badge label="Video intro" /> : null}
        </View>

        {p.roomie?.flat ? (
          <Text style={styles.roomFacts}>
            Room in their flat: {p.roomie.flat.area} · €{p.roomie.flat.rent}/month
            {p.roomie.flat.billsIncluded ? ' incl. bills' : ''} · from {formatDate(p.roomie.flat.availableFrom)} · you’d
            live with {p.firstName} and {p.roomie.roomieName}
          </Text>
        ) : h ? (
          <View style={styles.room}>
            <Text style={styles.headline}>“{h.headline}”</Text>
            <Text style={styles.roomFacts}>
              {h.area} · €{h.rentPerRoom}/month
              {h.billsIncluded ? ' incl. bills' : ''} · from {formatDate(h.availableFrom)} · {h.roomsFree} room
              {h.roomsFree > 1 ? 's' : ''} free
            </Text>
            <BlurredPhotoStrip hashes={h.roomPhotoHashes ?? []} note="The flat is shown in chat" height={90} />
          </View>
        ) : (
          <Text style={styles.meta}>
            Moving in from {formatDate(p.requirements.moveInEarliest)} · €{p.requirements.budgetMin}–
            {p.requirements.budgetMax}
          </Text>
        )}

        {m.strengths.length > 0 ? (
          <View style={{ gap: 4 }}>
            {m.strengths.map((s) => (
              <Text key={s} style={styles.strength}>
                ✓ {s}
              </Text>
            ))}
          </View>
        ) : null}
        {m.warnings.length > 0 ? (
          <View style={{ gap: 4 }}>
            {m.warnings.map((w) => (
              <Text key={w} style={styles.warning}>
                ! {w}
              </Text>
            ))}
          </View>
        ) : null}

        {state === 'connected' ? (
          <ButtonRow>
            <Button title="Profile" variant="quiet" onPress={open} grow={1} />
            <Button
              title={`Message ${p.firstName}`}
              onPress={() => router.push({ pathname: '/chat/[id]', params: { id: p.id } })}
              grow={2}
            />
          </ButtonRow>
        ) : state === 'locked' ? (
          <Button title={`Get the pass to see ${p.firstName}`} onPress={() => router.push('/pass')} />
        ) : interested ? (
          <Body muted>You’re interested. If {p.firstName} is too, you’ll be connected.</Body>
        ) : (
          <ButtonRow>
            <Button title="Skip" variant="quiet" onPress={onSkip} grow={1} />
            <Button title="Interested" onPress={onInterested} grow={2} />
          </ButtonRow>
        )}
      </Card>
    </Pressable>
  );
}

function MessagesLink() {
  const { open } = useMatchedIds();
  const threads = useChat((s) => s.threads);
  const readAt = useChat((s) => s.readAt);
  const groups = useGroups((s) => s.groups);
  // Group invites count as one unread each, so you notice them.
  const unread =
    open.reduce((n, id) => n + unreadCount(threadOf(threads, id), readAt[id]), 0) +
    groups.reduce((n, g) => {
      const thread = groupThreadId(g.chatId);
      return n + (g.invited ? 1 : unreadCount(threadOf(threads, thread), readAt[thread]));
    }, 0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `Messages, ${unread} unread` : 'Messages'}
      hitSlop={8}
      onPress={() => router.push('/chats')}
      style={styles.messagesLink}
    >
      <Text style={styles.headerLink} maxFontSizeMultiplier={HEADER_MAX_SCALE}>
        Messages
      </Text>
      {unread > 0 ? (
        <View style={styles.unreadDot}>
          <Text style={styles.unreadText} maxFontSizeMultiplier={HEADER_MAX_SCALE}>
            {unread}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export default function MatchesScreen() {
  const draft = useDraft();
  const [skipped, setSkipped] = useState<string[]>([]);
  const matched = useMatchedIds();
  const people = usePeople((s) => s.people);
  const usingDemoPeople = useAuth((s) => !isBackendConfigured || !s.account || s.account.demo);

  const myRoomie = useMyRoomies().link;
  const matches = useMemo(
    () =>
      rankMatches({ ...draftToProfile(draft), roomie: myRoomie }, people).filter(
        (m) => !skipped.includes(m.profile.id),
      ),
    // Re-rank only when the answers that matching uses change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      draft.role,
      draft.requirements,
      draft.host,
      draft.answers,
      draft.interests,
      draft.gender,
      skipped,
      people,
      myRoomie,
    ],
  );

  const onInterested = useShowInterest((id) => {
    const name = findPerson(id)?.firstName;
    if (useDraft.getState().hasPass) {
      Alert.alert('It’s a match', `You and ${name} both said Interested. Their photos and full profile are open now.`, [
        { text: 'Later', style: 'cancel' },
        { text: 'See profile', onPress: () => router.push({ pathname: '/profile/[id]', params: { id } }) },
      ]);
    } else {
      Alert.alert('It’s a match', `${name} said Interested too. Get the 3-month pass to see their photos and chat.`, [
        { text: 'Later', style: 'cancel' },
        { text: 'See the pass', onPress: () => router.push('/pass') },
      ]);
    }
  });

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerLeft: matched.open.length + matched.locked.length > 0 ? () => <MessagesLink /> : undefined,
          headerRight: () => (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.push('/account')}>
              <Text style={styles.headerLink} maxFontSizeMultiplier={HEADER_MAX_SCALE}>
                Account
              </Text>
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={matches}
        keyExtractor={(m) => m.profile.id}
        contentContainerStyle={{ padding: space.lg, gap: space.md }}
        ListHeaderComponent={
          <View style={styles.banner}>
            <Text style={styles.bannerText}>
              {matches.length} {matches.length === 1 ? 'person fits' : 'people fit'} your needs.
              {usingDemoPeople ? ' Showing demo people until you sign in with a real account.' : ''}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <Body muted>No one fits your needs yet. Try widening your budget, areas or move-in dates.</Body>
        }
        renderItem={({ item }) => (
          <MatchCard
            m={item}
            onInterested={() => onInterested(item.profile.id)}
            onSkip={() => setSkipped((s) => [...s, item.profile.id])}
          />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  messagesLink: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  unreadDot: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.white },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { fontFamily: fonts.display, fontSize: 21, color: colors.navy },
  meta: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  score: { alignItems: 'center' },
  scoreNumber: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.terracotta,
  },
  scoreLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.muted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  room: {
    backgroundColor: colors.cream,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.xs,
  },
  headline: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    lineHeight: 21,
    color: colors.ink,
  },
  roomFacts: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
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
  banner: {
    backgroundColor: colors.navy,
    borderRadius: radius.md,
    padding: space.md,
    marginBottom: space.xs,
  },
  bannerText: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    color: colors.mist,
  },
  connected: {
    backgroundColor: colors.good,
    borderRadius: radius.md,
    padding: space.md,
  },
  connectedText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.white,
  },
  headerLink: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.terracotta,
  },
});
