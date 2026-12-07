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
