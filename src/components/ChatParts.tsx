import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { FlatPhoto, Message, MeetUp, PlaceCard } from '@/features/chat/store';
import { signFlatPhotos } from '@/features/flat/photos';
import { timeLabel } from '@/lib/dates';
import { colors, fonts, radius, space } from '@/theme';

// The pieces of a chat screen shared by one-to-one chats (app/chat/[id].tsx) and group chats (app/group/[id].tsx).

export const MEET_UP_OPTIONS: MeetUp[] = [
  { when: 'Saturday, 11:00', place: 'A café on the Sliema promenade' },
  { when: 'Wednesday, 18:30', place: 'Upper Barrakka Gardens, Valletta' },
  { when: 'Sunday, 10:00', place: 'Spinola Bay, St Julian’s' },
];

export function PlaceView({ place, mine }: { place: PlaceCard; mine: boolean }) {
  const [reaction, setReaction] = useState<'like' | 'no' | null>(null);
  return (
    <View style={[chatStyles.card, mine ? chatStyles.cardMine : chatStyles.cardTheirs]}>
      {place.photos?.length ? (
        <FlatPhotoStrip photos={place.photos} />
      ) : place.photoHashes.length > 0 ? (
        <View style={chatStyles.placePhotos}>
          {place.photoHashes.slice(0, 2).map((hash, i) => (
            <Image
              key={hash}
              placeholder={{ blurhash: hash }}
              style={[chatStyles.placePhoto, i === 0 && { flex: 1.5 }]}
              accessibilityLabel="Photo of the flat"
            />
          ))}
          <Text style={chatStyles.demoTag}>Demo photos</Text>
        </View>
      ) : null}
      <View style={{ padding: space.md, gap: 4 }}>
        <Text style={chatStyles.cardKicker}>
          {place.ownFlat ? (mine ? 'Your flat' : 'Their flat') : 'A place we found'}
        </Text>
        <Text style={chatStyles.cardTitle}>
          {place.area} · €{place.rent}/month{place.billsIncluded ? ' incl. bills' : ''}
        </Text>
        <Text style={chatStyles.cardMeta}>{place.bedrooms} bedrooms</Text>
        {place.notes ? <Text style={chatStyles.cardBody}>{place.notes}</Text> : null}
        {!mine ? (
          <View style={chatStyles.reactions}>
            {(['like', 'no'] as const).map((r) => (
              <Pressable
                key={r}
                accessibilityRole="button"
                accessibilityState={{ selected: reaction === r }}
                onPress={() => setReaction(reaction === r ? null : r)}
                style={[chatStyles.reaction, reaction === r && chatStyles.reactionOn]}
              >
                <Text style={[chatStyles.reactionText, reaction === r && { color: colors.white }]}>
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

/** Real photos on a flat card: two in the card, all of them full screen when tapped. */
function FlatPhotoStrip({ photos }: { photos: FlatPhoto[] }) {
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  const [open, setOpen] = useState(false);
  const { width } = useWindowDimensions();
  const key = photos.map((p) => p.path).join('|');

  useEffect(() => {
    let active = true;
    void signFlatPhotos(key.split('|')).then((m) => active && setUrls(m));
    return () => {
      active = false;
    };
  }, [key]);

  const source = (p: FlatPhoto) => (urls.get(p.path) ? { uri: urls.get(p.path) } : undefined);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Photos of the flat, ${photos.length}. Tap to see them all.`}
        onPress={() => setOpen(true)}
        style={chatStyles.placePhotos}
      >
        {photos.slice(0, 2).map((p, i) => (
          <Image
            key={p.path}
            source={source(p)}
            placeholder={{ blurhash: p.blurhash }}
            transition={200}
            style={[chatStyles.placePhoto, i === 0 && { flex: 1.5 }]}
          />
        ))}
        {photos.length > 2 ? <Text style={chatStyles.demoTag}>+{photos.length - 2} more</Text> : null}
      </Pressable>
      <Modal visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={chatStyles.viewer}>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {photos.map((p) => (
              <Image
                key={p.path}
                source={source(p)}
                placeholder={{ blurhash: p.blurhash }}
                contentFit="contain"
                style={{ width, height: '100%' }}
                accessibilityLabel="Photo of the flat"
              />
            ))}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => setOpen(false)}
            style={chatStyles.viewerClose}
          >
            <Text style={chatStyles.viewerCloseText}>Close</Text>
          </Pressable>
        </View>
      </Modal>
    </>
  );
}

export function MeetUpView({ meetUp, mine }: { meetUp: MeetUp; mine: boolean }) {
  const [answer, setAnswer] = useState<'yes' | null>(null);
  return (
    <View style={[chatStyles.card, mine ? chatStyles.cardMine : chatStyles.cardTheirs, { padding: space.md, gap: 4 }]}>
      <Text style={chatStyles.cardKicker}>Meet-up suggested</Text>
      <Text style={chatStyles.cardTitle}>{meetUp.when}</Text>
      <Text style={chatStyles.cardBody}>{meetUp.place}</Text>
      {mine ? (
        <Text style={chatStyles.cardMeta}>Waiting for an answer</Text>
      ) : answer ? (
        <Text style={[chatStyles.cardMeta, { color: colors.good }]}>You said yes</Text>
      ) : (
        <View style={chatStyles.reactions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAnswer('yes')}
            style={[chatStyles.reaction, chatStyles.reactionOn]}
          >
            <Text style={[chatStyles.reactionText, { color: colors.white }]}>That works</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

/** One message. In a group chat, `senderName` shows who sent someone else's message. */
export function Bubble({
  m,
  onReport,
  senderName,
}: {
  m: Message;
  onReport: (messageId: string) => void;
  senderName?: string;
}) {
  const mine = m.from === 'me';
  return (
    <Pressable
      onLongPress={mine ? undefined : () => onReport(m.id)}
      accessibilityHint={mine ? undefined : 'Long press to report this message'}
      style={[chatStyles.line, mine ? chatStyles.lineMine : chatStyles.lineTheirs, m.pending && { opacity: 0.6 }]}
    >
      {senderName && !mine ? <Text style={chatStyles.sender}>{senderName}</Text> : null}
      {m.place ? (
        <PlaceView place={m.place} mine={mine} />
      ) : m.meetUp ? (
        <MeetUpView meetUp={m.meetUp} mine={mine} />
      ) : (
        <View style={[chatStyles.bubble, mine ? chatStyles.bubbleMine : chatStyles.bubbleTheirs]}>
          <Text style={[chatStyles.bubbleText, mine && { color: colors.white }]}>{m.text}</Text>
        </View>
      )}
      {m.hidden ? (
        <Text style={[chatStyles.time, chatStyles.notDelivered]}>
          Not delivered: asking for money before a viewing in person isn’t allowed.
        </Text>
      ) : (
        <Text style={[chatStyles.time, mine && { textAlign: 'right' }]}>
          {m.pending ? 'Sending…' : timeLabel(m.at)}
        </Text>
      )}
    </Pressable>
  );
}

export const chatStyles = StyleSheet.create({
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
  groupLink: { marginTop: space.sm, minHeight: 32, justifyContent: 'center' },
  groupLinkText: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: colors.terracotta },
  openError: { color: colors.terracotta, marginBottom: space.xs },
  time: { fontFamily: fonts.body, fontSize: 12, color: colors.muted, paddingHorizontal: 4 },
  sender: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.terracotta, paddingHorizontal: 4 },
  card: { width: 270, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1 },
  cardMine: { backgroundColor: colors.white, borderColor: colors.navy },
  cardTheirs: { backgroundColor: colors.white, borderColor: colors.line },
  cardKicker: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.terracotta },
  cardTitle: { fontFamily: fonts.display, fontSize: 19, color: colors.navy },
  cardMeta: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  cardBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.ink },
  placePhotos: { flexDirection: 'row', gap: 2, height: 140 },
  viewer: { flex: 1, backgroundColor: '#000' },
  viewerClose: {
    position: 'absolute',
    top: 60,
    right: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  viewerCloseText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.navy },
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
