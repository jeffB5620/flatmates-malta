const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** The first day of this month and the next `count - 1` months, as ISO dates with labels. */
export function upcomingMonths(count = 6, from: Date = new Date()): { value: string; label: string }[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + i, 1));
    return { value: iso(d), label: `${MONTHS.at(d.getUTCMonth())} ${d.getUTCFullYear()}` };
  });
}

/** Adds whole weeks to an ISO date. */
export function addWeeks(isoDate: string, weeks: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return iso(d);
}

/** "2027-03" from "2027-03-15": the month part, for matching people by month. */
export function monthOf(isoDate: string): string {
  return isoDate.slice(0, 7);
}

/** Number of days in the month of an ISO date. */
export function daysInMonth(isoDate: string): number {
  const [y, m] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Day of the month of an ISO date (15 for "2027-03-15"). */
export function dayOf(isoDate: string): number {
  return Number(isoDate.slice(8, 10)) || 1;
}

/** The same month on `day`, kept within the month (31 in February becomes the 28th or 29th). */
export function withDay(isoDate: string, day: number): string {
  const d = Math.min(Math.max(1, Math.floor(day) || 1), daysInMonth(isoDate));
  return `${monthOf(isoDate)}-${String(d).padStart(2, '0')}`;
}

/** Whole days from one ISO date to another (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** "1 Mar 2027" from "2027-03-01". */
export function formatDate(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${d} ${MONTHS.at(m - 1)} ${y}`;
}

/** "14:05" for today, "6 Dec" for earlier days. Used on chat messages. */
export function timeLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  return d.toDateString() === now.toDateString()
    ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** Whole years between an ISO birth date and `now`. */
export function ageFrom(birthDate: string, now: Date = new Date()): number {
  if (!birthDate) return 0;
  const [y, m, d] = birthDate.split('-').map(Number);
  let age = now.getUTCFullYear() - y;
  if (now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d)) age--;
  return age;
}

/** As someone types digits, shows them as "DD / MM / YYYY". */
export function formatBirthDateInput(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join(' / ');
}

/** "DD / MM / YYYY" (any separators) to an ISO date, or '' if it isn't a real date. */
export function parseBirthDate(text: string): string {
  const digits = text.replace(/\D/g, '');
  if (digits.length !== 8) return '';
  const d = Number(digits.slice(0, 2));
  const m = Number(digits.slice(2, 4));
  const y = Number(digits.slice(4, 8));
  const date = new Date(Date.UTC(y, m - 1, d));
  if (y < 1900 || date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return '';
  return iso(date);
}

/** "DD / MM / YYYY" from an ISO date, for showing a saved birth date in the field. */
export function birthDateToInput(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d} / ${m} / ${y}`;
}
