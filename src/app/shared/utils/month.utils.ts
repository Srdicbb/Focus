import { format } from 'date-fns';

/** 'yyyy-MM' key of a date's month, e.g. '2026-12'. */
export function toMonthKey(date: Date): string {
  return format(date, 'yyyy-MM');
}

export function currentMonthKey(): string {
  return toMonthKey(new Date());
}

/** First day of the month a key names. */
export function monthKeyToDate(monthKey: string): Date {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month - 1, 1);
}

/** All 12 month keys of a year, January first. */
export function monthKeysOfYear(year: number): string[] {
  return Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
}

/** The last `count` month keys up to and including the month of `end`, oldest first. */
export function lastMonthKeys(count: number, end: Date = new Date()): string[] {
  return Array.from({ length: count }, (_, i) =>
    toMonthKey(new Date(end.getFullYear(), end.getMonth() - (count - 1 - i), 1)),
  );
}

export function monthLabel(monthKey: string, pattern = 'MMMM yyyy'): string {
  return format(monthKeyToDate(monthKey), pattern);
}
