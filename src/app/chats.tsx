import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlurredAvatar } from '@/components/BlurredPhotos';
import { Body, Button } from '@/components/ui';
import { threadOf, unreadCount, useChat } from '@/features/chat/store';
import { useMatchedIds } from '@/features/matching/connections';
import { usePeople } from '@/features/people/store';
import { timeLabel } from '@/lib/dates';
import { colors, fonts, radius, space } from '@/theme';

function preview(text: string | undefined, place: boolean, meetUp: boolean): string {
  if (place) return 'Shared a place';
  if (meetUp) return 'Suggested a meet-up';
  return text ?? '';
}

export default function ChatsScreen() {
  const { open, locked } = useMatchedIds();
  const threads = useChat((s) => s.threads);
  const readAt = useChat((s) => s.readAt);
  const people = usePeople((s) => s.people);

  const rows = open
    .map((id) => {
      const p = people.find((x) => x.id === id);
      const messages = threadOf(threads, id);
      const last = messages[messages.length - 1];
      return p ? { p, last, unread: unreadCount(messages, readAt[id]) } : null;
    })
    .filter((r) => r !== null)
    // Newest first; new matches you haven't messaged yet go on top.
    .sort((a, b) => ((a.last?.at ?? '9') < (b.last?.at ?? '9') ? 1 : -1));

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.p.id}
        contentContainerStyle={{ padding: space.lg, gap: space.sm, flexGrow: 1 }}
        ListHeaderComponent={
          locked.length > 0 ? (
            <View style={styles.locked}>
              <Text style={styles.lockedTitle}>
                {locked.length} {locked.length === 1 ? 'match is' : 'matches are'} waiting to chat
              </Text>
              <Text style={styles.lockedBody}>Get the 3-month pass to see them and start talking.</Text>
              <Button title="See the pass" onPress={() => router.push('/pass')} />
            </View>
          ) : null
        }
        ListEmptyComponent={
          locked.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No chats yet</Text>
              <Body muted style={{ textAlign: 'center' }}>
                A chat opens when you and someone both say Interested.
              </Body>
            </View>
          ) : null
        }
        renderItem={({ item: { p, last, unread } }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Chat with ${p.firstName}${unread ? `, ${unread} unread` : ''}`}
            onPress={() => router.push({ pathname: '/chat/[id]', params: { id: p.id } })}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
          >
            <BlurredAvatar hash={p.photoHashes[0]} initial={p.firstName.slice(0, 1)} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.rowTop}>
                <Text style={styles.name}>
                  {p.firstName}
                  {p.host ? <Text style={styles.hostTag}> · has a room</Text> : null}
                </Text>
                {last ? <Text style={styles.time}>{timeLabel(last.at)}</Text> : null}
              </View>
              <View style={styles.rowTop}>
                <Text style={[styles.preview, unread > 0 && styles.previewUnread]} numberOfLines={1}>
                  {last
                    ? `${last.from === 'me' ? 'You: ' : ''}${preview(last.text, !!last.place, !!last.meetUp)}`
                    : 'New match. Say hello!'}
                </Text>
                {unread > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{unread}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.navy },
  hostTag: { fontFamily: fonts.body, fontSize: 14, color: colors.terracotta },
  time: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  preview: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  previewUnread: { color: colors.ink, fontFamily: fonts.bodyMedium },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: colors.terracotta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.white },
  locked: {
    backgroundColor: colors.navy,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.sm,
    marginBottom: space.sm,
  },
  lockedTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.white },
  lockedBody: { fontFamily: fonts.body, fontSize: 15, color: colors.mist, marginBottom: space.sm },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.xl },
  emptyTitle: { fontFamily: fonts.display, fontSize: 24, color: colors.navy },
});
