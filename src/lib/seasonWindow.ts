import type { SeasonWindow } from '../data/seasons';

/**
 * Takvim penceresi kontrolü. Dini bayramlar yıla göre kaydığı için pencereler
 * yaklaşık tutulur; yıl sınırını geçen aralıklar da desteklenir.
 */
export function inSeasonWindow(date: Date, window: SeasonWindow): boolean {
  const month = date.getMonth();
  const day = date.getDate();
  const value = month * 100 + day;
  const start = window.startMonth * 100 + window.startDay;
  const end = window.endMonth * 100 + window.endDay;
  if (start <= end) return value >= start && value <= end;
  return value >= start || value <= end;
}
