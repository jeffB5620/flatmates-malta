import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, Switch, Text, View } from 'react-native';

import { Body, Button, Card } from '@/components/ui';
import { useAuth } from '@/features/auth/store';
import { askForPush, pushStatus, type PushStatus } from '@/features/notifications/push';
import { ALL_ON, loadPushPrefs, type PushPrefs, savePushPrefs } from '@/features/notifications/settings';
import { colors, fonts, space } from '@/theme';

const ROWS: { key: keyof PushPrefs; title: string; hint: string }[] = [
  { key: 'messages', title: 'Messages', hint: 'Someone sends you a message' },
  { key: 'likes', title: 'Interested', hint: 'Someone says Interested in you' },
  { key: 'matches', title: 'Matches', hint: 'You both said Interested' },
];

/** Account → Notifications: the phone's permission, and on/off for each kind (saved on the server). */
export function NotificationSettings() {
  const userId = useAuth((s) => (s.account && !s.account.demo ? s.account.id : null));
  const [status, setStatus] = useState<PushStatus | null>(null);
  // Starts as "all on" (the default) so the switches always work; saved choices replace it when they arrive.
  const [prefs, setPrefs] = useState<PushPrefs>(ALL_ON);
  const [error, setError] = useState<string | null>(null);
  /** Set once the person flips a switch, so a late load doesn't undo what they just chose. */
  const touched = useRef(false);

  // Check the phone's permission again when coming back from the Settings app.
  useEffect(() => {
    void pushStatus().then(setStatus);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void pushStatus().then(setStatus);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!userId) return;
    touched.current = false;
    loadPushPrefs(userId)
      .then((p) => {
        if (!touched.current) setPrefs(p);
      })
      .catch(() => setError('Couldn’t load your choices. Check your connection.'));
  }, [userId]);

  if (!userId) return null;

  const toggle = async (key: keyof PushPrefs, value: boolean) => {
    touched.current = true;
    const before = prefs;
    const next = { ...before, [key]: value };
    setPrefs(next);
    setError(null);
    try {
      await savePushPrefs(userId, next);
    } catch {
      setPrefs(before);
      setError('Not saved. Check your connection and try again.');
    }
  };

  return (
    <View style={{ gap: space.sm }}>
      {status === 'undetermined' ? (
        <Card style={{ gap: space.sm }}>
          <Body>Get a notification when someone messages you, says Interested or matches with you.</Body>
          <Button title="Turn on notifications" onPress={() => void askForPush().then(setStatus)} />
        </Card>
      ) : null}
      {status === 'denied' ? (
        <Card style={{ gap: space.sm }}>
          <Body>Notifications are off for Flatmates Malta in your phone’s settings.</Body>
          <Button title="Open Settings" variant="secondary" onPress={() => void Linking.openSettings()} />
        </Card>
      ) : null}
      <Card style={styles.rows}>
        {ROWS.map((row, i) => (
          <View key={row.key} style={[styles.row, i === ROWS.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{row.title}</Text>
              <Text style={styles.rowHint}>{row.hint}</Text>
            </View>
            <Switch
              accessibilityLabel={`${row.title} notifications`}
              value={prefs[row.key]}
              onValueChange={(v) => void toggle(row.key, v)}
              trackColor={{ true: colors.navy, false: colors.line }}
            />
          </View>
        ))}
      </Card>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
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
  rowHint: { fontFamily: fonts.body, fontSize: 15, color: colors.muted },
  error: { fontFamily: fonts.body, fontSize: 15, color: colors.terracotta },
});
