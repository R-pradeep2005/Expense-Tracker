export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export type Period = 'month' | 'year';

const pad = (n: number) => String(n).padStart(2, '0');

/** Start (inclusive) and end (exclusive) of the local month or year holding `date`. */
export function periodRange(date: Date, period: Period): { start: number; end: number } {
  const y = date.getFullYear();
  const m = date.getMonth();
  return period === 'month'
    ? { start: new Date(y, m, 1).getTime(), end: new Date(y, m + 1, 1).getTime() }
    : { start: new Date(y, 0, 1).getTime(), end: new Date(y + 1, 0, 1).getTime() };
}

/** Always lands on the 1st, so stepping from the 31st can't skip a month. */
export function shiftPeriod(date: Date, period: Period, by: number): Date {
  return period === 'month'
    ? new Date(date.getFullYear(), date.getMonth() + by, 1)
    : new Date(date.getFullYear() + by, date.getMonth(), 1);
}

export const periodLabel = (d: Date, period: Period) =>
  period === 'month' ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : String(d.getFullYear());

export const formatDate = (d: Date) =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} (${WEEKDAYS[d.getDay()]})`;

export const formatTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export const monthYear = (d: Date) => `${pad(d.getMonth() + 1)}.${d.getFullYear()}`;

/** Weeks of a month (Sunday first), padded with nulls outside the month. */
export function calendarWeeks(month: Date): (number | null)[][] {
  const lead = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
