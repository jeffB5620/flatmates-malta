import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { NotificationSettings } from '@/components/NotificationSettings';
import { Body, Button, Card, Heading, Label, Screen } from '@/components/ui';
import { deleteAccount, signOut } from '@/features/auth/api';
import { useAuth } from '@/features/auth/store';
import { QUESTIONS } from '@/features/matching/questions';
import { useDraft } from '@/features/profile/draft';
import { editHref } from '@/features/profile/edit';
import { useMyRoomies, useRefreshRoomiesOnFocus } from '@/features/roomies/actions';
import { ageFrom, formatDate } from '@/lib/dates';
import { openLegal } from '@/lib/legal';
import { colors, fonts, space } from '@/theme';

/** One tappable line in "Your profile": what it is, and a short reminder of what you said. */
function EditRow({
  title,
  summary,
  href,
  last,
}: {
  title: string;
  summary: string;
  href: Parameters<typeof router.push>[0];
  /** The bottom row has no divider under it. */
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Opens it for editing"
      onPress={() => router.push(href)}
      style={({ pressed }) => [styles.row, last && { borderBottomWidth: 0 }, pressed && { opacity: 0.6 }]}
    >
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {summary ? <Text style={styles.rowSummary}>{summary}</Text> : null}
      </View>
      <Text style={styles.chevron} accessibilityElementsHidden importantForAccessibility="no">
        ›
      </Text>
    </Pressable>
  );
}

function ProfileRows() {
  const d = useDraft();
  const r = d.requirements;
  const yesNo = (b: boolean) => (b ? 'yes' : 'no');
  const answered = QUESTIONS.filter((q) => d.answers[q.id]).length;
  const about = [d.firstName, d.birthDate ? String(ageFrom(d.birthDate)) : '', d.occupation].filter(Boolean).join(', ');
  const needs = [
    `€${r.budgetMin}–${r.budgetMax}`,
    r.areas.length ? r.areas.join(', ') : 'anywhere',
    r.moveInEarliest ? `from ${formatDate(r.moveInEarliest)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const room = [
    d.host.area,
    `€${d.host.rentPerRoom} a room`,
    d.host.availableFrom ? `from ${formatDate(d.host.availableFrom)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const living = `Smoker: ${yesNo(r.smoker)} · Pet: ${yesNo(r.hasPet)}`;

  return (
    <Card style={styles.rows}>
      <EditRow title="About you" summary={about} href={editHref('about')} />
      {d.role === 'host' ? (
        <EditRow title="Your room" summary={room} href={editHref('host')} />
      ) : (
        <EditRow title="What you need" summary={needs} href={editHref('needs')} />
      )}
      <EditRow title="Living together" summary={living} href={editHref('living')} />
      <EditRow
        title="How you live"
        summary={`${answered} of ${QUESTIONS.length} answered${d.interests.length ? ` · ${d.interests.length} interests` : ''}`}
        href={editHref('lifestyle')}
      />
      <EditRow
        title="Your music"
        summary={
          [d.anthem ? `Anthem: ${d.anthem.title}` : '', d.topArtists?.length ? `${d.topArtists.length} artists` : '']
            .filter(Boolean)
            .join(' · ') || 'Add your anthem and top artists'
        }
        href="/account/music"
        last
      />
    </Card>
  );
}

/** A seeker on their own who found a flat with a free room becomes a host (roomies use the roomie screen). */
function FoundAFlat() {
  const mine = useMyRoomies();
  if (mine.link) return null;
  const go = () =>
    Alert.alert(
      'Found a flat with a room to fill?',
      'You’ll add your room and become a host. If you have a pass for looking, you pay only the difference for the Host pass.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Add my room', onPress: () => router.push('/onboarding/host?switch=1') },
      ],
    );
  return <Button title="I’ve found a flat with a room to fill" variant="quiet" onPress={go} />;
}

function RoomieRow() {
  useRefreshRoomiesOnFocus();
  const mine = useMyRoomies();
  const summary = mine.link
    ? `${mine.link.roomieName} · ${mine.link.plan === 'have_flat' ? 'you have a flat: details and photos' : 'finding a flat together. Have a room? Add it here'}`
    : mine.incoming.length
      ? `${mine.incoming.length} request${mine.incoming.length > 1 ? 's' : ''} waiting for you`
      : mine.outgoing.length
        ? 'Request sent'
        : 'Link up with someone you matched with';
  return (
    <Card style={styles.rows}>
      <EditRow title={mine.link ? 'Your roomie' : 'Add a roomie'} summary={summary} href="/account/roomie" last />
    </Card>
  );
}

const PROVIDER_LABEL = { email: 'email and password', apple: 'Apple', google: 'Google' } as const;

export default function AccountScreen() {
  const account = useAuth((s) => s.account);
  const firstName = useDraft((s) => s.firstName);
  const role = useDraft((s) => s.role);
  const [busy, setBusy] = useState(false);

  const leave = () => {
    router.dismissAll();
    router.replace('/');
  };

  const confirmSignOut = () =>
    Alert.alert(
      'Sign out?',
      account?.demo ? 'This is a demo account, so your profile on this phone is cleared.' : undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out',
          onPress: async () => {
            await signOut();
            leave();
          },
        },
      ],
    );

  const confirmDelete = () =>
    Alert.alert(
      'Delete your account?',
      'This removes your profile, photos, matches and messages for good. It can’t be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            const result = await deleteAccount();
            setBusy(false);
            if (result.ok) leave();
            else Alert.alert('Not deleted', result.message);
          },
        },
      ],
    );

  return (
    <Screen>
      <Heading>{firstName ? `${firstName}’s account` : 'Your account'}</Heading>
      <Card style={{ gap: space.sm }}>
        <Label>Signed in with</Label>
        <Text style={styles.value}>{account ? PROVIDER_LABEL[account.provider] : 'Not signed in'}</Text>
        {account?.email && <Text style={styles.email}>{account.email}</Text>}
        {account?.demo && <Text style={styles.demo}>Demo account, kept on this phone only.</Text>}
      </Card>

      <Label>Your profile</Label>
      <ProfileRows />
      {role === 'seeker' ? (
        <>
          <Label>Roomies</Label>
          <RoomieRow />
          <FoundAFlat />
        </>
      ) : null}
      {account && !account.demo ? (
        <>
          <Label>Notifications</Label>
          <NotificationSettings />
        </>
      ) : null}

      {account && !account.demo && (
        <Button title="Your photos" variant="secondary" onPress={() => router.push('/account/photos')} />
      )}
      {account && !account.demo && role === 'host' && (
        <Button title="Photos of the flat" variant="secondary" onPress={() => router.push('/account/flat-photos')} />
      )}
      <Button title="Sign out" variant="secondary" disabled={busy} onPress={confirmSignOut} />

      <View style={styles.legal}>
        {(
          [
            ['support', 'Help and contact'],
            ['terms', 'Terms of use'],
            ['privacy', 'Privacy policy'],
          ] as const
        ).map(([page, title]) => (
          <Pressable key={page} accessibilityRole="link" onPress={() => openLegal(page)} hitSlop={6}>
            <Text style={styles.legalLink}>{title}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.danger}>
        <Label>Delete account</Label>
        <Body muted>
          Deletes your profile, photos and matches. Messages you sent stay in the other person’s chat, without your
          name. A pass you paid for isn’t refunded by deleting; refunds go through the App Store or Google Play.
        </Body>
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={confirmDelete}
          hitSlop={8}
          style={({ pressed }) => pressed && { opacity: 0.6 }}
        >
          <Text style={styles.deleteText}>{busy ? 'Deleting…' : 'Delete my account'}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  value: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.navy },
  email: { fontFamily: fonts.body, fontSize: 16, color: colors.ink },
  demo: { fontFamily: fonts.body, fontSize: 14, color: colors.muted },
  danger: { gap: space.sm, marginTop: space.lg },
  legal: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.lg, rowGap: space.sm },
  legalLink: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.navy, textDecorationLine: 'underline' },
  rows: { paddingVertical: 0, paddingHorizontal: 0, gap: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: 17, color: colors.navy },
  rowSummary: { fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  chevron: { fontFamily: fonts.body, fontSize: 26, color: colors.muted },
  deleteText: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.terracotta },
});
