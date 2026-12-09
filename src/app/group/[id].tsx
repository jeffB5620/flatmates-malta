import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bubble, chatStyles as styles, MEET_UP_OPTIONS } from '@/components/ChatParts';
import { Body } from '@/components/ui';
import { groupThreadId, namesLabel } from '@/features/chat/groups';
import {
  blockPerson,
  leaveGroup,
  loadGroupThread,
  REPORT_REASONS,
  reportPerson,
  sendGroupMessage,
  useGroups,
} from '@/features/chat/remote';
import { checkOutgoing } from '@/features/chat/safety';
import { type Message, useChat, useThread } from '@/features/chat/store';
import { usePeople } from '@/features/people/store';
import { useDraft } from '@/features/profile/draft';
import { colors, HEADER_MAX_SCALE, space } from '@/theme';

/** A roomie group chat: two roomies and a third person. */
export default function GroupChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const threadId = groupThreadId(id);
  const group = useGroups((s) => s.groups.find((g) => g.chatId === id));
  const people = usePeople((s) => s.people);
  const messages = useThread(threadId);
  const markRead = useChat((s) => s.markRead);
  const draft = useDraft();
  const viewerIsHost = draft.role === 'host';
  const [text, setText] = useState('');
  const [openError, setOpenError] = useState<string | null>(null);
  const list = useRef<FlatList<Message>>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    markRead(threadId);
  }, [threadId, markRead, messages.length]);

  const joined = group && !group.invited;
  useEffect(() => {
    if (!joined) return;
    let active = true;
    loadGroupThread(id).catch((e: unknown) => active && setOpenError(e instanceof Error ? e.message : 'Try again.'));
    return () => {
      active = false;
    };
  }, [id, joined]);

  if (!group || group.invited) {
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <View style={{ padding: space.lg }}>
          <Body muted>
            {group ? 'Join this group from your Messages first.' : 'You’re no longer in this group chat.'}
          </Body>
        </View>
      </SafeAreaView>
    );
  }

  const nameOf = (personId: string | undefined) => people.find((p) => p.id === personId)?.firstName ?? 'Someone';
  const others = group.others.map((m) => ({ ...m, name: nameOf(m.id) }));
  const title = namesLabel(others.map((m) => m.name));
  const waiting = others.filter((m) => !m.joined);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/chats'));

  const send = (m: Parameters<typeof sendGroupMessage>[1]) => void sendGroupMessage(id, m);

  const confirmLeave = () =>
    Alert.alert('Leave this group?', 'You won’t see it again and can’t come back.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: async () => {
          try {
            await leaveGroup(id);
            leave();
          } catch (e) {
            Alert.alert('Couldn’t leave', e instanceof Error ? e.message : 'Try again.');
          }
        },
      },
    ]);

  const confirmBlock = (personId: string, name: string) =>
    Alert.alert(`Block ${name}?`, 'You won’t see each other again and you leave this group. They aren’t told.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: async () => {
          try {
            await blockPerson(personId);
            leave();
          } catch (e) {
            Alert.alert('Not blocked', e instanceof Error ? e.message : 'Try again.');
          }
        },
      },
    ]);

  const report = (personId: string, messageId?: string) => {
    const name = nameOf(personId);
    Alert.alert(messageId ? 'Report this message' : `Report ${name}`, 'What’s wrong? Our team looks at every report.', [
      ...REPORT_REASONS.map((reason) => ({
        text: reason,
        onPress: async () => {
          try {
            await reportPerson(personId, reason, messageId);
            Alert.alert('Thanks for telling us', `Do you also want to block ${name}?`, [
              { text: 'Not now', style: 'cancel' },
              { text: `Block ${name}`, style: 'destructive', onPress: () => confirmBlock(personId, name) },
            ]);
          } catch (e) {
            Alert.alert('Not reported', e instanceof Error ? e.message : 'Try again.');
          }
        },
      })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const reportMessage = (messageId: string) => {
    const from = messages.find((m) => m.id === messageId)?.senderId;
    if (from) report(from, messageId);
  };

  const openSafety = () =>
    Alert.alert(title, undefined, [
      ...others.map((m) => ({ text: `Report or block ${m.name}`, onPress: () => report(m.id) })),
      { text: 'Leave group', style: 'destructive', onPress: confirmLeave },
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
            <Text style={styles.headerName} numberOfLines={1} maxFontSizeMultiplier={HEADER_MAX_SCALE}>
              {title}
            </Text>
          ),
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Report someone or leave the group"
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
                Group chat with {title}.
                {waiting.length
                  ? ` ${namesLabel(waiting.map((m) => m.name))} hasn’t joined yet and sees your messages once they do.`
                  : ''}{' '}
                Meet somewhere public first, and never pay anything before seeing the room in person.
              </Text>
            </View>
          }
          renderItem={({ item }) => <Bubble m={item} onReport={reportMessage} senderName={nameOf(item.senderId)} />}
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
            placeholder="Message the group"
            placeholderTextColor={colors.muted}
            style={styles.input}
            multiline
            accessibilityLabel="Message the group"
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
