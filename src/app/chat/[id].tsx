import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlurredAvatar } from '@/components/BlurredPhotos';
import { Body } from '@/components/ui';
import { checkOutgoing } from '@/features/chat/safety';
import { blockPerson, isRealChat, loadThread, REPORT_REASONS, reportPerson, sendMessage } from '@/features/chat/remote';
import { type Message, type MeetUp, type PlaceCard, useChat, useThread } from '@/features/chat/store';
import { useConnectionState } from '@/features/matching/connections';
import { usePerson } from '@/features/people/store';
import { useDraft } from '@/features/profile/draft';
import { timeLabel } from '@/lib/dates';
import { colors, fonts, HEADER_MAX_SCALE, radius, space } from '@/theme';

const MEET_UP_OPTIONS: MeetUp[] = [
  { when: 'Saturday, 11:00', place: 'A café on the Sliema promenade' },
  { when: 'Wednesday, 18:30', place: 'Upper Barrakka Gardens, Valletta' },
  { when: 'Sunday, 10:00', place: 'Spinola Bay, St Julian’s' },
];

function PlaceView({ place, mine }: { place: PlaceCard; mine: boolean }) {
  const [reaction, setReaction] = useState<'like' | 'no' | null>(null);
  return (
    <View style={[styles.card, mine ? styles.cardMine : styles.cardTheirs]}>
      {place.photoHashes.length > 0 ? (
        <View style={styles.placePhotos}>
          {place.photoHashes.slice(0, 2).map((hash, i) => (
            <Image
              key={hash}
              placeholder={{ blurhash: hash }}
              style={[styles.placePhoto, i === 0 && { flex: 1.5 }]}
              accessibilityLabel="Photo of the flat"
            />
          ))}
          <Text style={styles.demoTag}>Demo photos</Text>
        </View>
      ) : (
        <View style={styles.noPhotos}>
          <Text style={styles.noPhotosText}>Photos are added here once the app has its backend</Text>
        </View>
      )}
      <View style={{ padding: space.md, gap: 4 }}>
        <Text style={styles.cardKicker}>
          {place.ownFlat ? (mine ? 'Your flat' : 'Their flat') : 'A place we found'}
        </Text>
        <Text style={styles.cardTitle}>
          {place.area} · €{place.rent}/month{place.billsIncluded ? ' incl. bills' : ''}
        </Text>
        <Text style={styles.cardMeta}>{place.bedrooms} bedrooms</Text>
        {place.notes ? <Text style={styles.cardBody}>{place.notes}</Text> : null}
        {!mine ? (
          <View style={styles.reactions}>
            {(['like', 'no'] as const).map((r) => (
              <Pressable
                key={r}
                accessibilityRole="button"
                accessibilityState={{ selected: reaction === r }}
                onPress={() => setReaction(reaction === r ? null : r)}
                style={[styles.reaction, reaction === r && styles.reactionOn]}
              >
                <Text style={[styles.reactionText, reaction === r && { color: colors.white }]}>
                  {r === 'like' ? 'Like it' : 'Not for me'}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

function MeetUpView({ meetUp, mine }: { meetUp: MeetUp; mine: boolean }) {
  const [answer, setAnswer] = useState<'yes' | null>(null);
  return (
    <View style={[styles.card, mine ? styles.cardMine : styles.cardTheirs, { padding: space.md, gap: 4 }]}>
      <Text style={styles.cardKicker}>Meet-up suggested</Text>
      <Text style={styles.cardTitle}>{meetUp.when}</Text>
      <Text style={styles.cardBody}>{meetUp.place}</Text>
      {mine ? (
        <Text style={styles.cardMeta}>Waiting for an answer</Text>
      ) : answer ? (
        <Text style={[styles.cardMeta, { color: colors.good }]}>You said yes</Text>
      ) : (
        <View style={styles.reactions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAnswer('yes')}
            style={[styles.reaction, styles.reactionOn]}
          >
            <Text style={[styles.reactionText, { color: colors.white }]}>That works</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Bubble({ m, onReport }: { m: Message; onReport: (messageId: string) => void }) {
  const mine = m.from === 'me';
  return (
    <Pressable
      onLongPress={mine ? undefined : () => onReport(m.id)}
      accessibilityHint={mine ? undefined : 'Long press to report this message'}
      style={[styles.line, mine ? styles.lineMine : styles.lineTheirs, m.pending && { opacity: 0.6 }]}
    >
      {m.place ? (
        <PlaceView place={m.place} mine={mine} />
      ) : m.meetUp ? (
        <MeetUpView meetUp={m.meetUp} mine={mine} />
      ) : (
        <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
          <Text style={[styles.bubbleText, mine && { color: colors.white }]}>{m.text}</Text>
        </View>
      )}
      {m.hidden ? (
        <Text style={[styles.time, styles.notDelivered]}>
          Not delivered: asking for money before a viewing in person isn’t allowed.
        </Text>
      ) : (
        <Text style={[styles.time, mine && { textAlign: 'right' }]}>{m.pending ? 'Sending…' : timeLabel(m.at)}</Text>
      )}
    </Pressable>
  );
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const p = usePerson(id);
  const state = useConnectionState(id);
  const messages = useThread(id);
  const send = (m: Parameters<typeof sendMessage>[1]) => void sendMessage(id, m);
  const markRead = useChat((s) => s.markRead);
  const draft = useDraft();
  const viewerIsHost = draft.role === 'host';
  const [text, setText] = useState('');
  const list = useRef<FlatList<Message>>(null);
  const insets = useSafeAreaInsets();

  const [openError, setOpenError] = useState<string | null>(null);

  useEffect(() => {
    markRead(id);
  }, [id, markRead, messages.length]);

  // Real chats: open (or find) the chat on the server and load its messages.
  useEffect(() => {
    if (state !== 'connected' || !isRealChat(id)) return;
    let active = true;
    loadThread(id).catch((e: unknown) => active && setOpenError(e instanceof Error ? e.message : 'Try again.'));
    return () => {
      active = false;
    };
  }, [id, state]);

  if (!p || state !== 'connected') {
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <View style={{ padding: space.lg }}>
          <Body muted>Chat opens once you’re matched and have the pass.</Body>
        </View>
      </SafeAreaView>
    );
  }

  const name = p.firstName;
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/chats'));

  const confirmBlock = () =>
    Alert.alert(`Block ${name}?`, 'You won’t see each other again and this chat closes. They aren’t told.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: async () => {
          try {
            await blockPerson(id);
            leave();
          } catch (e) {
            Alert.alert('Not blocked', e instanceof Error ? e.message : 'Try again.');
          }
        },
      },
    ]);

  const report = (messageId?: string) =>
    Alert.alert(messageId ? 'Report this message' : `Report ${name}`, 'What’s wrong? Our team looks at every report.', [
      ...REPORT_REASONS.map((reason) => ({
        text: reason,
        onPress: async () => {
          try {
            await reportPerson(id, reason, messageId);
            Alert.alert('Thanks for telling us', `Do you also want to block ${name}?`, [
              { text: 'Not now', style: 'cancel' },
              { text: `Block ${name}`, style: 'destructive', onPress: confirmBlock },
            ]);
          } catch (e) {
            Alert.alert('Not reported', e instanceof Error ? e.message : 'Try again.');
          }
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);

  const openSafety = () =>
    Alert.alert(name, undefined, [
      { text: `Report ${name}`, onPress: () => report() },
      { text: `Block ${name}`, style: 'destructive', onPress: confirmBlock },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    const check = checkOutgoing(body, viewerIsHost);
    if (!check.ok) {
      Alert.alert('Message not sent', check.reason);
      return;
    }
    send({ text: body });
    setText('');
  };

  const openMore = () => {
    const shareFlat = viewerIsHost
      ? [
          {
            text: 'Show my flat',
            onPress: () =>
              send({
                place: {
                  area: draft.host.area,
                  rent: draft.host.rentPerRoom,
                  billsIncluded: draft.host.billsIncluded,
                  bedrooms: draft.host.roomsFree + 1,
                  photoHashes: [],
                  notes: draft.host.headline,
                  ownFlat: true,
                },
              }),
          },
        ]
      : [];
    Alert.alert('Add to the chat', undefined, [
      ...shareFlat,
      {
        text: 'Suggest a meet-up',
        onPress: () =>
          Alert.alert('Suggest a meet-up', 'Pick a public place to meet first.', [
            ...MEET_UP_OPTIONS.map((o) => ({ text: `${o.when}: ${o.place}`, onPress: () => send({ meetUp: o }) })),
            { text: 'Cancel', style: 'cancel' as const },
          ]),
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityHint={`Opens ${p.firstName}’s profile`}
              onPress={() => router.push({ pathname: '/profile/[id]', params: { id } })}
              style={styles.headerTitle}
            >
              <BlurredAvatar hash={p.photoHashes[0]} initial={p.firstName.slice(0, 1)} size={32} />
              <Text style={styles.headerName} maxFontSizeMultiplier={HEADER_MAX_SCALE}>
                {p.firstName}
              </Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Report or block ${p.firstName}`}
              hitSlop={8}
              onPress={openSafety}
            >
              <Text style={styles.more} maxFontSizeMultiplier={HEADER_MAX_SCALE}>
                •••
              </Text>
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + 52}
      >
        <FlatList
          ref={list}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: space.md, gap: space.sm }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={
            <View style={styles.tip}>
              {openError ? <Text style={[styles.tipText, styles.openError]}>{openError}</Text> : null}
              <Text style={styles.tipText}>
                You matched with {p.firstName}. Keep chatting here until you’ve met, meet somewhere public first, and
                never pay anything before seeing the room in person.
              </Text>
            </View>
          }
          renderItem={({ item }) => <Bubble m={item} onReport={report} />}
        />
        <View style={styles.composer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a meet-up or place"
            onPress={openMore}
            style={styles.plus}
          >
            <Text style={styles.plusText}>+</Text>
          </Pressable>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={`Message ${p.firstName}`}
            placeholderTextColor={colors.muted}
            style={styles.input}
            multiline
            accessibilityLabel={`Message ${p.firstName}`}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !text.trim() }}
            disabled={!text.trim()}
            onPress={submit}
            style={[styles.send, !text.trim() && { opacity: 0.4 }]}
          >
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  headerName: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.navy },
  tip: { backgroundColor: colors.mist, borderRadius: radius.md, padding: space.md, marginBottom: space.sm },
  tipText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.navy },
  line: { maxWidth: '82%', gap: 2 },
  lineMine: { alignSelf: 'flex-end' },
  lineTheirs: { alignSelf: 'flex-start' },
  bubble: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.lg },
  bubbleMine: { backgroundColor: colors.navy, borderBottomRightRadius: 6 },
  bubbleTheirs: { backgroundColor: colors.white, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.line },
  bubbleText: { fontFamily: fonts.body, fontSize: 16, lineHeight: 22, color: colors.ink },
  notDelivered: { color: colors.terracotta, textAlign: 'right' },
  more: { fontFamily: fonts.bodySemiBold, fontSize: 18, color: colors.navy, paddingHorizontal: 4 },
  openError: { color: colors.terracotta, marginBottom: space.xs },
  time: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, paddingHorizontal: 4 },
  card: { width: 270, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1 },
  cardMine: { backgroundColor: colors.white, borderColor: colors.navy },
  cardTheirs: { backgroundColor: colors.white, borderColor: colors.line },
  cardKicker: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.terracotta },
  cardTitle: { fontFamily: fonts.display, fontSize: 19, color: colors.navy },
  cardMeta: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  cardBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.ink },
  placePhotos: { flexDirection: 'row', gap: 2, height: 140 },
  placePhoto: { flex: 1, height: '100%' },
  demoTag: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.white,
    backgroundColor: 'rgba(20,41,75,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  noPhotos: {
    height: 80,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.md,
  },
  noPhotosText: { fontFamily: fonts.body, fontSize: 13, color: colors.muted, textAlign: 'center' },
  reactions: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  reaction: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    justifyContent: 'center',
  },
  reactionOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  reactionText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.navy },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    padding: space.sm,
    paddingHorizontal: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.cream,
  },
  plus: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusText: { fontFamily: fonts.bodyMedium, fontSize: 24, color: colors.navy, marginTop: -2 },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    paddingHorizontal: space.md,
    paddingTop: 11,
    paddingBottom: 11,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
  },
  send: {
    height: 44,
    paddingHorizontal: space.md,
    borderRadius: 22,
    backgroundColor: colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.white },
});
