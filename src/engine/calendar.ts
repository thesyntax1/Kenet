import { addDays, dayKey, parseDay } from '../lib/date';

export interface CalendarDay {
  key: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
}

/**
 * Ay ızgarası: pazartesi başlangıçlı, 6 hafta (42 hücre).
 * Sabit yükseklik, aylar arasında zıplamayı önler.
 */
export function monthCalendar(year: number, monthIndex: number, today = new Date()): CalendarDay[] {
  const first = new Date(year, monthIndex, 1);
  const offset = (first.getDay() + 6) % 7;
  const start = addDays(dayKey(first), -offset);
  const todayKey = dayKey(today);
  return Array.from({ length: 42 }, (_, index) => {
    const key = addDays(start, index);
    const date = parseDay(key);
    return {
      key,
      day: date.getDate(),
      inMonth: date.getMonth() === monthIndex && date.getFullYear() === year,
      isToday: key === todayKey,
      isFuture: key > todayKey,
    };
  });
}

export function monthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function parseMonthKey(key: string, fallback = new Date()): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})$/.exec(key);
  if (!match) return { year: fallback.getFullYear(), month: fallback.getMonth() };
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (month < 0 || month > 11) return { year: fallback.getFullYear(), month: fallback.getMonth() };
  return { year, month };
}

export function shiftMonth(year: number, monthIndex: number, delta: number): { year: number; month: number } {
  const date = new Date(year, monthIndex + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}
