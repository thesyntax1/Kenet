import type { BadgeStats } from '../data/badges';
import { BADGES } from '../data/badges';
import { CATEGORY_ORDER } from '../data/tasks';
import { dayKey, daysBetween, weekStartKey } from '../lib/date';
import type { AppState, CategoryId, Completion } from '../types';

export function emptyCategoryCounts(): Record<CategoryId, number> {
  return CATEGORY_ORDER.reduce((acc, c) => ({ ...acc, [c]: 0 }), {} as Record<CategoryId, number>);
}

export function countByCategory(completions: Completion[]): Record<CategoryId, number> {
  const counts = emptyCategoryCounts();
  for (const c of completions) counts[c.category] = (counts[c.category] ?? 0) + 1;
  return counts;
}

export function completionsOn(completions: Completion[], key: string): Completion[] {
  return completions.filter((c) => c.day === key);
}

export function completedDays(completions: Completion[]): Set<string> {
  return new Set(completions.map((c) => c.day));
}

export function perfectWeeks(completions: Completion[]): number {
  const weeks: Record<string, Set<string>> = {};
  for (const c of completions) {
    const wk = weekStartKey(c.day);
    weeks[wk] = weeks[wk] ?? new Set();
    weeks[wk].add(c.day);
  }
  return Object.values(weeks).filter((days) => days.size >= 7).length;
}

export function returnedAfterBreak(completions: Completion[]): boolean {
  const days = [...new Set(completions.map((c) => c.day))].sort();
  for (let i = 1; i < days.length; i += 1) {
    if (daysBetween(days[i - 1], days[i]) >= 7) return true;
  }
  return false;
}

export function badgeStats(state: AppState): BadgeStats {
  const completions = state.completions;
  const byCategory = countByCategory(completions);
  const distinct = new Set(completions.map((c) => c.taskId)).size;
  const night = completions.filter((c) => new Date(c.at).getHours() >= 22).length;
  const morning = completions.filter((c) => new Date(c.at).getHours() < 8).length;
  const challenges = Object.values(state.challenges).filter((c) => c.done).length;
  return {
    total: completions.length,
    byCategory,
    socialTasks: byCategory.sosyal ?? 0,
    photos: completions.filter((c) => c.hasPhoto).length,
    audios: completions.filter((c) => c.hasAudio).length,
    night,
    morning,
    distinct,
    longestStreak: Math.max(state.streak.longest, state.streak.current),
    currentStreak: state.streak.current,
    challenges,
    socialShared: completions.filter((c) => c.shared).length,
    kindness: completions.filter((c) => c.sub === 'nezaket' || c.sub === 'aile').length,
    mystery: byCategory.gizem ?? 0,
    friends: 0,
    freezesUsed: 0,
    returnedAfterBreak: returnedAfterBreak(completions),
    perfectWeeks: perfectWeeks(completions),
  };
}

export interface WeeklyReport {
  weekKey: string;
  days: { key: string; count: number; categories: CategoryId[] }[];
  total: number;
  sparks: number;
  byCategory: Record<CategoryId, number>;
  topCategory: CategoryId | null;
  activeDays: number;
  bestDay: string | null;
}

export function weeklyReport(completions: Completion[], reference: Date = new Date()): WeeklyReport {
  const start = weekStartKey(dayKey(reference));
  const startDate = new Date(`${start}T00:00:00`);
  const days: WeeklyReport['days'] = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    const key = dayKey(d);
    const items = completions.filter((c) => c.day === key);
    days.push({ key, count: items.length, categories: [...new Set(items.map((c) => c.category))] });
  }
  const weekItems = days.flatMap((d) => completions.filter((c) => c.day === d.key));
  const byCategory = countByCategory(weekItems);
  const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  return {
    weekKey: start,
    days,
    total: weekItems.length,
    sparks: weekItems.reduce((sum, c) => sum + c.sparks, 0),
    byCategory,
    topCategory: sorted[0] && sorted[0][1] > 0 ? (sorted[0][0] as CategoryId) : null,
    activeDays: days.filter((d) => d.count > 0).length,
    bestDay: days.slice().sort((a, b) => b.count - a.count)[0]?.key ?? null,
  };
}

export function completionRate(completions: Completion[], days = 14): number {
  const today = new Date();
  let done = 0;
  for (let i = 0; i < days; i += 1) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    const any = completions.some((c) => c.day === key);
    if (any) done += 1;
  }
  return done / days;
}

export function distinctWeeksActive(completions: Completion[]): number {
  return new Set(completions.map((c) => weekStartKey(c.day))).size;
}

export function totalBadges(): number {
  return BADGES.length;
}
