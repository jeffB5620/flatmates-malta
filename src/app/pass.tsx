import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { PurchasesStoreProduct } from 'react-native-purchases';

import { Body, Button, Card, Heading, Screen } from '@/components/ui';
import { PRICES } from '@/features/payments/prices';
import { buyPass, loadPassProduct, paymentsLive, waitForPass } from '@/features/payments/purchases';
import { useDraft } from '@/features/profile/draft';
import { colors, DISPLAY_MAX_SCALE, fonts, space } from '@/theme';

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
      ['Chat and plan viewings', 'Message your matches, share flats you find and suggest a meet-up.'],
      ['Find a third with your roomie', 'Start a group chat with your roomie and someone you matched with.'],
      ['Unlimited Interested', 'Free accounts can show interest in 3 people.'],
    ],
  },
  host: {
    kicker: 'Host pass',
    title: 'Put your room in front of the right people.',
    body: 'Your room goes live once the Host pass is paid. One payment covers three months.',
    benefits: [
      ['Shown first', 'People looking for a room see hosts before anyone else, in your area and budget.'],
      ['See and chat with matches', 'Photos, full profile and chat with everyone who matches you.'],
      ['Your headline on every card', 'People see your headline, rent and area before they open your profile.'],
      ['Your flat stays private', 'Room photos and the address are shared only in chat, with people you choose.'],
    ],
  },
};

const STORE = Platform.OS === 'android' ? 'Google Play' : 'the App Store';

// With a real account and a store key, the button takes a real payment (see features/payments).
// Demo accounts, or a phone without the key, get the old demo button that unlocks this phone only.
export function PassView({ kind }: { kind: Kind }) {
  const hasPass = useDraft((s) => (kind === 'host' ? s.host.hasHostPass : s.hasPass));
  const set = useDraft((s) => s.set);
  const setHost = useDraft((s) => s.setHost);
  const c = CONTENT[kind];
  const live = paymentsLive();

  const [product, setProduct] = useState<PurchasesStoreProduct | null>(null);
  const [loading, setLoading] = useState(live);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(false);

  const loadProduct = () => {
    setLoading(true);
    void loadPassProduct(kind).then((p) => {
      setProduct(p);
      setLoading(false);
    });
  };
  useEffect(() => {
    if (!live || hasPass) return;
    let current = true;
    void loadPassProduct(kind).then((p) => {
      if (!current) return;
      setProduct(p);
      setLoading(false);
    });
    return () => {
      current = false;
    };
  }, [live, hasPass, kind]);

  const afterPaid = () => {
    if (kind === 'host') {
      set({ onboarded: true });
      router.replace('/matches');
    } else {
      router.back();
    }
  };

  const unlockDemo = () => {
    set({ hasPass: true });
    if (kind === 'host') setHost({ hasHostPass: true });
    afterPaid();
  };

  const pay = async () => {
    if (!product || busy) return;
    setBusy(true);
    try {
      const result = await buyPass(kind, product);
      if (result === 'active') afterPaid();
      else if (result === 'pending') setPending(true);
    } catch (e) {
      Alert.alert('Payment didn’t go through', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const checkAgain = async () => {
    setBusy(true);
    const result = await waitForPass(kind, 3);
    setBusy(false);
    if (result === 'active') afterPaid();
    else Alert.alert('Not there yet', 'Your payment is safe. Your pass appears as soon as the store confirms it.');
  };

  const price = product?.priceString ?? PRICES[kind].label;
  const payTitle = busy
    ? 'Waiting for the store…'
    : kind === 'host'
      ? `Pay ${price} and publish my room`
      : `Unlock for ${price}`;

  const liveFooter = pending ? (
    <View style={{ gap: space.sm }}>
      <Text style={styles.note}>
        Payment received. Your pass appears in a minute or two, as soon as {STORE} confirms it.
      </Text>
      <Button title={busy ? 'Checking…' : 'Check again'} onPress={() => void checkAgain()} />
    </View>
  ) : !loading && !product ? (
    <View style={{ gap: space.sm }}>
      <Text style={styles.note}>We couldn’t reach {STORE}. Check your connection and try again.</Text>
      <Button title="Try again" onPress={loadProduct} />
    </View>
  ) : (
    <View style={{ gap: space.sm }}>
      <Button title={loading ? 'Loading…' : payTitle} disabled={loading || busy} onPress={() => void pay()} />
      <Text style={styles.small}>
        {PRICES[kind].founding ? 'Founding member price. ' : ''}One payment for three months, no subscription. Paid
        through {STORE}.
      </Text>
      <Pressable onPress={() => void checkAgain()} disabled={busy} hitSlop={8}>
        <Text style={styles.link}>Already paid? Check again</Text>
      </Pressable>
    </View>
  );

  const demoFooter = (
    <View style={{ gap: space.sm }}>
      <Button
        title={
          kind === 'host'
            ? `Pay ${PRICES.host.label} and publish my room (demo)`
            : `Unlock for ${PRICES.seeker.label} (demo)`
        }
        onPress={unlockDemo}
      />
      <Text style={styles.small}>
        {PRICES[kind].founding ? 'Founding member price. ' : ''}One payment for three months, no subscription. Payments
        aren’t connected on this account, so this is free for now.
      </Text>
    </View>
  );

  return (
    <Screen
      footer={
        hasPass ? (
          <Button
            title="Back to my matches"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/matches'))}
          />
        ) : live ? (
          liveFooter
        ) : (
          demoFooter
        )
      }
    >
      <View style={styles.hero}>
        <Text style={styles.kicker}>
          {PRICES[kind].founding ? 'Founding member · ' : ''}
          {c.kicker}
        </Text>
        <Text style={styles.title} maxFontSizeMultiplier={DISPLAY_MAX_SCALE}>
          {c.title}
        </Text>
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
  note: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.navy, textAlign: 'center' },
  link: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.navy, textAlign: 'center' },
});
