import { useState } from 'react';
import { View } from 'react-native';

import { Body, ChipGroup, Field, Section } from '@/components/ui';
import { dayOf, monthOf, upcomingMonths, withDay } from '@/lib/dates';
import { space } from '@/theme';

/**
 * A month, plus an optional day of that month. Matching looks at the whole month, so a
 * different day never hides anyone: the day just tells the other person your exact date.
 */
export function MoveInDate({
  title,
  value,
  onChange,
}: {
  title: string;
  /** ISO date, or '' before a month is picked. */
  value: string;
  onChange: (isoDate: string) => void;
}) {
  const months = upcomingMonths(6);
  const [dayText, setDayText] = useState(value && dayOf(value) > 1 ? String(dayOf(value)) : '');
  const month = value ? `${monthOf(value)}-01` : '';

  const pickMonth = (m: string) => onChange(withDay(m, Number(dayText) || 1));
  const typeDay = (t: string) => {
    const digits = t.replace(/\D/g, '').slice(0, 2);
    setDayText(digits);
    if (month) onChange(withDay(month, Number(digits) || 1));
  };
  const clamped = value && dayText && Number(dayText) !== dayOf(value);

  return (
    <Section title={title}>
      <ChipGroup options={months} value={month || undefined} onChange={pickMonth} />
      <View style={{ gap: space.xs }}>
        <Field
          label="Day of the month (optional)"
          value={dayText}
          onChangeText={typeDay}
          placeholder="Any day"
          keyboardType="number-pad"
          maxLength={2}
        />
        <Body muted>
          {clamped
            ? `That month has ${dayOf(value)} days, so we’ve used the ${dayOf(value)}th.`
            : 'You’ll still match with people moving that month on other days, in case one of you can stay somewhere else in between.'}
        </Body>
      </View>
    </Section>
  );
}
