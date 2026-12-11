import { createContext, useContext, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, DISPLAY_MAX_SCALE, fonts, radius, space } from '@/theme';

export function Screen({
  children,
  footer,
  scroll = true,
}: {
  children: ReactNode;
  footer?: ReactNode;
  scroll?: boolean;
}) {
  const body = !scroll ? null : Platform.OS === 'android' ? (
    // Android: scrolls the text box you're typing in above the keyboard.
    <KeyboardAwareScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      bottomOffset={space.lg}
    >
      {children}
    </KeyboardAwareScrollView>
  ) : (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      // Keeps the text box you're typing in above the keyboard, and lets a swipe down put the keyboard away.
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
    >
      {children}
    </ScrollView>
  );
  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      {body ?? <View style={[styles.content, { flex: 1 }]}>{children}</View>}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

export function Heading({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return (
    <Text style={[styles.heading, style]} maxFontSizeMultiplier={DISPLAY_MAX_SCALE}>
      {children}
    </Text>
  );
}

export function Body({ children, style, muted }: { children: ReactNode; style?: TextStyle; muted?: boolean }) {
  return <Text style={[styles.body, muted && { color: colors.muted }, style]}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled,
  style,
  grow,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'quiet';
  disabled?: boolean;
  style?: ViewStyle;
  /** Share of the width inside a ButtonRow. Ignored when the row is stacked. */
  grow?: number;
}) {
  const v = buttonVariants[variant];
  const stacked = useContext(StackedRow);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        v.box,
        grow !== undefined && !stacked && { flex: grow },
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.85 },
        style,
      ]}
    >
      <Text style={[styles.buttonText, v.text]}>{title}</Text>
    </Pressable>
  );
}

const StackedRow = createContext(false);

/** Buttons side by side; stacked one above the other when the phone's text size is large. */
export function ButtonRow({ children }: { children: ReactNode }) {
  const stacked = useWindowDimensions().fontScale > 1.25;
  return (
    <StackedRow.Provider value={stacked}>
      <View style={stacked ? styles.buttonColumn : styles.buttonRow}>{children}</View>
    </StackedRow.Provider>
  );
}

const buttonVariants = {
  primary: { box: { backgroundColor: colors.terracotta }, text: { color: colors.white } },
  secondary: { box: { backgroundColor: colors.navy }, text: { color: colors.white } },
  quiet: {
    box: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.line },
    text: { color: colors.navy },
  },
} as const;

export function Chip({
  label,
  selected,
  onPress,
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected, disabled && { opacity: 0.4 }]}
    >
      <Text style={[styles.chipText, selected && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export function ChipGroup<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.chipRow}>
      {options.map((o) => (
        <Chip key={o.value} label={o.label} selected={value === o.value} onPress={() => onChange(o.value)} />
      ))}
    </View>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <Label>{label}</Label>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={[styles.input, style]}
        {...props}
      />
    </View>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Label>{title}</Label>
      {children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Badge({ label, tone = 'navy' }: { label: string; tone?: 'navy' | 'terracotta' | 'good' }) {
  const bg = tone === 'terracotta' ? colors.terracotta : tone === 'good' ? colors.good : colors.navy;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.progressTrack} accessibilityLabel={`Step ${step} of ${total}`}>
      <View style={[styles.progressFill, { width: `${(step / total) * 100}%` }]} />
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { padding: space.lg, gap: space.lg },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.cream,
  },
  heading: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, color: colors.navy },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.ink },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  button: {
    borderRadius: radius.pill,
    paddingVertical: 15,
    paddingHorizontal: space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontFamily: fonts.bodySemiBold, fontSize: 16, textAlign: 'center' },
  buttonRow: { flexDirection: 'row', gap: space.sm },
  buttonColumn: { gap: space.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  chipSelected: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.navy },
  input: {
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    padding: space.md,
    gap: space.sm,
  },
  badge: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.white },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: colors.line, overflow: 'hidden' },
  progressFill: { height: 4, backgroundColor: colors.terracotta },
});
