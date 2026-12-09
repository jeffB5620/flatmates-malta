import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BlurredAvatar } from '@/components/BlurredPhotos';
import { Body, Button, ButtonRow } from '@/components/ui';
import { type Group, groupThreadId, namesLabel } from '@/features/chat/groups';
import { respondToGroupInvite, useGroups } from '@/features/chat/remote';
import { type Message, threadOf, unreadCount, useChat } from '@/features/chat/store';
import { useMatchedIds } from '@/features/matching/connections';
import { usePeople } from '@/features/people/store';
import { timeLabel } from '@/lib/dates';
import { colors, fonts, radius, space } from '@/theme';

function preview(text: string | undefined, place: boolean, meetUp: boolean): string {
  if (place) return 'Shared a place';
  if (meetUp) return 'Suggested a meet-up';
  return text ?? '';
}

type Row = {
  key: string;
  title: string;
  /** Shown after the name, e.g. "has a room". */
  tag?: string;
  avatar: { hash?: string; initial: string };
  last?: Message;
  unread: number;
  /** Who sent the last message, in a group. */
  lastFrom?: string;
  open: () => void;
  label: string;
};

/** An invite to a roomie group chat: join or say no. */
function GroupInvite({ group, nameOf }: { group: Group; nameOf: (id: string | null) => string }) {
  const [busy, setBusy] = useState(false);
  const names = namesLabel(group.others.map((m) => nameOf(m.id)));
  const answer = async (accept: boolean) => {
    setBusy(true);
    try {
      await respondToGroupInvite(group.chatId, accept);
      if (accept) router.push({ pathname: '/group/[id]', params: { id: group.chatId } });
    } catch (e) {
      Alert.alert('Something went wrong', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.invite}>
      <Text style={styles.inviteTitle}>{nameOf(group.startedBy)} started a group chat</Text>
      <Text style={styles.inviteBody}>
        {names} are roomies looking for a third person. Join to chat with both of them. You’ll see their messages once
        you join.
      </Text>
      <ButtonRow>
        <Button title="No thanks" variant="quiet" disabled={busy} onPress={() => void answer(false)} grow={1} />
        <Button title="Join" disabled={busy} onPress={() => void answer(true)} grow={2} />
      </ButtonRow>
    </View>
  );
}

export default function ChatsScreen() {
  const { open, locked } = useMatchedIds();
  const threads = useChat((s) => s.threads);
  const readAt = useChat((s) => s.readAt);
  const people = usePeople((s) => s.people);
  const groups = useGroups((s) => s.groups);
  const nameOf = (id: string | null | undefined) => people.find((x) => x.id === id)?.firstName ?? 'Someone';

  const personRows: Row[] = open.flatMap((id) => {
    const p = people.find((x) => x.id === id);
    if (!p) return [];
    const messages = threadOf(threads, id);
    const unread = unreadCount(messages, readAt[id]);
    return [
      {
        key: id,
        title: p.firstName,
        tag: p.host ? 'has a room' : undefined,
        avatar: { hash: p.photoHashes[0], initial: p.firstName.slice(0, 1) },
        last: messages[messages.length - 1],
        unread,
        open: () => router.push({ pathname: '/chat/[id]', params: { id } }),
        label: `Chat with ${p.firstName}${unread ? `, ${unread} unread` : ''}`,
      },
    ];
  });
  const groupRows: Row[] = groups
    .filter((g) => !g.invited)
    .map((g) => {
      const thread = groupThreadId(g.chatId);
      const messages = threadOf(threads, thread);
      const last = messages[messages.length - 1];
      const title = namesLabel(g.others.map((m) => nameOf(m.id)));
      const unread = unreadCount(messages, readAt[thread]);
      const first = g.others[0] ? people.find((x) => x.id === g.others[0].id) : undefined;
      return {
        key: thread,
        title,
        tag: 'group',
        avatar: { hash: first?.photoHashes[0], initial: title.slice(0, 1) },
        last,
        unread,
        lastFrom: last && last.from === 'them' ? nameOf(last.senderId) : undefined,
        open: () => router.push({ pathname: '/group/[id]', params: { id: g.chatId } }),
        label: `Group chat with ${title}${unread ? `, ${unread} unread` : ''}`,
      };
    });
  const invites = groups.filter((g) => g.invited);

  // Newest first; new matches you haven't messaged yet go on top.
  const rows = [...personRows, ...groupRows].sort((a, b) => ((a.last?.at ?? '9') < (b.last?.at ?? '9') ? 1 : -1));

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={{ padding: space.lg, gap: space.sm, flexGrow: 1 }}
        ListHeaderComponent={
          <>
            {invites.map((g) => (
              <GroupInvite key={g.chatId} group={g} nameOf={nameOf} />
            ))}
            {locked.length > 0 ? (
              <View style={styles.locked}>
                <Text style={styles.lockedTitle}>
                  {locked.length} {locked.length === 1 ? 'match is' : 'matches are'} waiting to chat
                </Text>
                <Text style={styles.lockedBody}>Get the 3-month pass to see them and start talking.</Text>
                <Button title="See the pass" onPress={() => router.push('/pass')} />
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={
          locked.length === 0 && invites.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No chats yet</Text>
              <Body muted style={{ textAlign: 'center' }}>
                A chat opens when you and someone both say Interested.
              </Body>
            </View>
          ) : null
        }
        renderItem={({ item: { title, tag, avatar, last, unread, lastFrom, open: openRow, label } }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={openRow}
            style={({ pressed }) => [styles.row, pressed && { opacity: 0.85 }]}
          >
            <BlurredAvatar hash={avatar.hash} initial={avatar.initial} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.rowTop}>
                <Text style={[styles.name, { flex: 1 }]} numberOfLines={1}>
                  {title}
                  {tag ? <Text style={styles.hostTag}> · {tag}</Text> : null}
                </Text>
                {last ? <Text style={styles.time}>{timeLabel(last.at)}</Text> : null}
              </View>
              <View style={styles.rowTop}>
                <Text style={[styles.preview, unread > 0 && styles.previewUnread]} numberOfLines={1}>
                  {last
                    ? `${last.from === 'me' ? 'You: ' : lastFrom ? `${lastFrom}: ` : ''}${preview(last.text, !!last.place, !!last.meetUp)}`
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
  invite: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.terracotta,
    padding: space.lg,
    gap: space.sm,
    marginBottom: space.sm,
  },
  inviteTitle: { fontFamily: fonts.display, fontSize: 21, color: colors.navy },
  inviteBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.ink, marginBottom: space.xs },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.xl },
  emptyTitle: { fontFamily: fonts.display, fontSize: 24, color: colors.navy },
});
