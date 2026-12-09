import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BlurredAvatar } from '@/components/BlurredPhotos';
import { Bubble, chatStyles, MEET_UP_OPTIONS } from '@/components/ChatParts';
import { Body } from '@/components/ui';
import { checkOutgoing } from '@/features/chat/safety';
import {
  blockPerson,
  isRealChat,
  loadThread,
  REPORT_REASONS,
  reportPerson,
  sendMessage,
  startRoomieGroup,
} from '@/features/chat/remote';
import { type Message, useChat, useThread } from '@/features/chat/store';
import { useConnectionState } from '@/features/matching/connections';
import { usePerson } from '@/features/people/store';
import { useDraft } from '@/features/profile/draft';
import { useMyRoomies } from '@/features/roomies/actions';
import { colors, HEADER_MAX_SCALE, space } from '@/theme';

const styles = chatStyles;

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
  const roomie = useMyRoomies().link;
  const [starting, setStarting] = useState(false);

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

  // Roomies: bring your roomie into a group chat with this person. They're asked to join first.
  const canStartGroup = !!roomie && roomie.roomieId !== id && isRealChat(id);
  const startGroup = () =>
    Alert.alert(
      `Start a group chat with ${roomie?.roomieName} and ${name}?`,
      `${roomie?.roomieName} joins straight away. ${name} is asked first, and sees the messages once they say yes.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Start group',
          onPress: async () => {
            setStarting(true);
            try {
              const chatId = await startRoomieGroup(id);
              router.push({ pathname: '/group/[id]', params: { id: chatId } });
            } catch (e) {
              Alert.alert('Group not started', e instanceof Error ? e.message : 'Try again.');
            } finally {
              setStarting(false);
            }
          },
        },
      ],
    );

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
      ...(canStartGroup ? [{ text: `Start a group with ${roomie?.roomieName}`, onPress: startGroup }] : []),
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
              {canStartGroup ? (
                <Pressable accessibilityRole="button" disabled={starting} onPress={startGroup} style={styles.groupLink}>
                  <Text style={styles.groupLinkText}>
                    Start a group chat with {roomie?.roomieName} and {p.firstName} ›
                  </Text>
                </Pressable>
              ) : null}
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
