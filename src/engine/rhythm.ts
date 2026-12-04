import { addDays, dayKey } from '../lib/date';
import type { MoodId } from '../types';

export interface MoodStripEntry {
  day: string;
  mood: MoodId | null;
}

/**
 * Son N günün ruh hali şeridi. Boş günler `null` döner: eksik gün utandırmaz,
 * yalnızca şeritte boşluk olur.
 */
export function moodStrip(
  moodsByDay: Record<string, MoodId>,
  days = 14,
  endKey: string = dayKey(),
): MoodStripEntry[] {
  const count = Math.max(1, Math.min(60, Math.round(days)));
  const entries: MoodStripEntry[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const day = addDays(endKey, -index);
    entries.push({ day, mood: moodsByDay[day] ?? null });
  }
  return entries;
}

export interface MoodStripSummary {
  marked: number;
  total: number;
  top: MoodId | null;
  /** İşaretlenen günlerin toplam günlere oranı (0–1). */
  ratio: number;
}

export function moodStripSummary(entries: MoodStripEntry[]): MoodStripSummary {
  const counts = new Map<MoodId, number>();
  for (const entry of entries) {
    if (!entry.mood) continue;
    counts.set(entry.mood, (counts.get(entry.mood) ?? 0) + 1);
  }
  let top: MoodId | null = null;
  let topCount = 0;
  for (const [mood, count] of counts) {
    if (count > topCount) {
      top = mood;
      topCount = count;
    }
  }
  const marked = entries.filter((entry) => Boolean(entry.mood)).length;
  return {
    marked,
    total: entries.length,
    top,
    ratio: entries.length ? marked / entries.length : 0,
  };
}

/**
 * Ritüel adımlarının ilerlemesi. UI ve testler aynı hesabı kullansın diye
 * ayrı bir yardımcı: tamamlanan adım sayısı, oranı ve bitip bitmediği.
 */
export function ritualProgress(steps: { done: boolean }[]): { done: number; total: number; ratio: number; complete: boolean } {
  const total = steps.length;
  const done = steps.filter((step) => step.done).length;
  return { done, total, ratio: total ? done / total : 0, complete: total > 0 && done === total };
}
