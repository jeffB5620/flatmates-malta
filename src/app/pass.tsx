import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Body, Button, Card, Heading, Screen } from '@/components/ui';
import { useDraft } from '@/features/profile/draft';
import { colors, fonts, space } from '@/theme';
import { PRICES } from '@/features/payments/prices';

type Kind = 'seeker' | 'host';

const CONTENT: Record<
  Kind,
  { kicker: string; title: string; body: string; benefits: readonly (readonly [string, string])[] }
> = {
  seeker: {
    kicker: '3-month pass',
    title: 'See who you matched with.',
    body: 'One payment covers three months. That’s how long most people need to find their flatmates.',
    benefits: [
      ['See your matches', 'Photos, full profile and how you compare, as soon as you both say Interested.'],
      ['Chat and plan viewings', 'Message your matches, share flats you find and form a group of up to 4.'],
      ['Unlimited Interested', 'Free accounts can show interest in 3 people.'],
      ['Help from an agent', 'Ask us to pass your group to a vetted agent who finds the flat.'],
    ],
  },
  host: {
    kicker: 'Host pass',
    title: 'Put your room in front of the right people.',
    body: 'Your room goes live once the Host pass is paid. One payment covers three months.',
    benefits: [
      ['Shown first', 'People looking for a room see hosts before anyone else, in your area and budget.'],
      ['See and chat with matches', 'Photos, full profile and chat with everyone who matches you.'],
      ['Promote your room', 'Your headline on every card, a share link for social media, and an optional Boost.'],
      ['Your flat stays private', 'Room photos and the address are shared only in chat, with people you choose.'],
    ],
  },
};

// Payments (App Store / Google Play through RevenueCat) are not connected yet.
// The button unlocks the pass on this phone only, so the paid screens can be tried.
export function PassView({ kind }: { kind: Kind }) {
  const hasPass = useDraft((s) => (kind === 'host' ? s.host.hasHostPass : s.hasPass));
  const set = useDraft((s) => s.set);
  const setHost = useDraft((s) => s.setHost);
  const c = CONTENT[kind];

  const unlock = () => {
    set({ hasPass: true });
    if (kind === 'host') {
      setHost({ hasHostPass: true });
      set({ onboarded: true });
      router.replace('/matches');
    } else {
      router.back();
    }
  };

  return (
    <Screen
      footer={
        hasPass ? (
          <Button
            title="Back to my matches"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/matches'))}
          />
        ) : (
          <View style={{ gap: space.sm }}>
            <Button
              title={
                kind === 'host'
                  ? `Pay ${PRICES.host.label} and publish my room (demo)`
                  : `Unlock for ${PRICES.seeker.label} (demo)`
              }
              onPress={unlock}
            />
            <Text style={styles.small}>
              {PRICES[kind].founding ? 'Founding member price. ' : ''}One payment for three months, no subscription.
              Payments aren’t connected yet, so this is free for now.
            </Text>
          </View>
        )
      }
    >
      <View style={styles.hero}>
        <Text style={styles.kicker}>
          {PRICES[kind].founding ? 'Founding member · ' : ''}
          {c.kicker}
        </Text>
        <Text style={styles.title}>{c.title}</Text>
        <Text style={styles.heroBody}>{c.body}</Text>
      </View>

      {hasPass ? (
        <Card>
          <Body>{kind === 'host' ? 'Your room is live.' : 'You have the pass. Your matches are open.'}</Body>
        </Card>
      ) : null}

      <Heading style={{ fontSize: 22, lineHeight: 28 }}>What you get</Heading>
      <View style={{ gap: space.md }}>
        {c.benefits.map(([title, text]) => (
          <View key={title} style={styles.row}>
            <Text style={styles.tick}>✓</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.rowTitle}>{title}</Text>
              <Text style={styles.rowText}>{text}</Text>
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

export default function PassScreen() {
  return <PassView kind="seeker" />;
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.navy, borderRadius: 20, padding: space.lg, gap: space.sm },
  kicker: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.peach,
  },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.white },
  heroBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.mist },
  row: { flexDirection: 'row', gap: space.md },
  tick: { fontFamily: fonts.bodySemiBold, fontSize: 18, color: colors.terracotta, width: 20 },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.navy },
  rowText: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
  small: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17, color: colors.muted, textAlign: 'center' },
});
