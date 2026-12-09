import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import { Body, Button, ButtonRow, Card } from '@/components/ui';
import type { Profile } from '@/features/matching/types';
import { removeRoomie, requestRoomie, respondToRoomie, useMyRoomies } from '@/features/roomies/actions';
import { colors, fonts, radius, space } from '@/theme';

/** "Roomie: Ben ›", like the partner tag on dating apps. Opens the roomie's profile. */
export function RoomieTag({ p }: { p: Profile }) {
  if (!p.roomie) return null;
  const { roomieId, roomieName, plan } = p.roomie;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Roomie: ${roomieName}. Open their profile`}
      onPress={() => router.push({ pathname: '/profile/[id]', params: { id: roomieId } })}
      style={styles.tag}
    >
      <Text style={styles.tagText}>
        Roomie: <Text style={styles.tagName}>{roomieName}</Text> ›
      </Text>
      <Text style={styles.tagPlan}>
        {plan === 'have_flat' ? 'Have a flat, looking for a third' : 'Looking for a flat and a third together'}
      </Text>
    </Pressable>
  );
}

/**
 * On a matched seeker's profile: ask them to be your roomie, answer their request, or see that you're linked.
 * Shown only between two seekers who matched.
 */
export function RoomieAction({ p }: { p: Profile }) {
  const mine = useMyRoomies();
  if (mine.link?.roomieId === p.id) {
    return (
      <Card style={styles.card}>
        <Text style={styles.title}>{p.firstName} is your roomie</Text>
        <Body muted>Change what you’re looking for, or unlink, from your Account.</Body>
      </Card>
    );
  }
  const incoming = mine.incoming.find((r) => r.fromId === p.id);
  if (incoming) {
    return (
      <Card style={styles.card}>
        <Text style={styles.title}>{p.firstName} asked you to be roomies</Text>
        <Body muted>You’ll show on each other’s profiles and look for a third person together.</Body>
        <ButtonRow>
          <Button
            title="Decline"
            variant="quiet"
            onPress={() => void respondToRoomie(incoming.linkId, false)}
            grow={1}
          />
          <Button title="Accept" onPress={() => void respondToRoomie(incoming.linkId, true)} grow={2} />
        </ButtonRow>
      </Card>
    );
  }
  const outgoing = mine.outgoing.find((r) => r.toId === p.id);
  if (outgoing) {
    return (
      <Card style={styles.card}>
        <Text style={styles.title}>Roomie request sent</Text>
        <Body muted>You’ll be linked once {p.firstName} accepts.</Body>
        <Button title="Cancel request" variant="quiet" onPress={() => void removeRoomie(outgoing.linkId)} />
      </Card>
    );
  }
  if (mine.link || p.roomie) return null;
  return (
    <Card style={styles.card}>
      <Text style={styles.title}>Looking together?</Text>
      <Body muted>
        Link up with {p.firstName} as roomies. You’ll show on each other’s profiles and find a third person together.
        It’s free.
      </Body>
      <Button
        title={`Add ${p.firstName} as your roomie`}
        variant="secondary"
        onPress={() =>
          Alert.alert(
            `Ask ${p.firstName} to be your roomie?`,
            'They can accept or decline. Either of you can unlink later.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Send request', onPress: () => void requestRoomie(p.id) },
            ],
          )
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.peach,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    gap: 2,
  },
  tagText: { fontFamily: fonts.body, fontSize: 15, color: colors.navy },
  tagName: { fontFamily: fonts.bodySemiBold },
  tagPlan: { fontFamily: fonts.body, fontSize: 13, color: colors.navy },
  card: { gap: space.sm },
  title: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.navy },
});
