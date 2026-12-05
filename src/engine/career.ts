import type { AppState } from '../types';
import { BADGES } from '../data/badges';
import { levelInfo } from '../data/levels';
import { dayKey, daysBetween, parseDay, weekStartKey } from '../lib/date';

export interface CareerStats {
  level: number;
  xp: number;
  total: number;
  distinct: number;
  activeDays: number;
  longestStreak: number;
  badges: number;
  badgesTotal: number;
  bestWeek: number;
  focusMinutes: number;
  focusSessions: number;
  pathsCompleted: number;
  cards: number;
  joinedDays: number;
}

/** Profilde gösterilen, cihazda hesaplanan kariyer özeti. */
export function careerStats(state: AppState): CareerStats {
  const completions = state.completions ?? [];
  const weekCounts = new Map<string, number>();
  const days = new Set<string>();
  const tasks = new Set<string>();
  for (const completion of completions) {
    days.add(completion.day);
    tasks.add(completion.taskId);
    const week = weekStartKey(completion.day);
    weekCounts.set(week, (weekCounts.get(week) ?? 0) + 1);
  }
  const joined = state.profile?.joinedAt?.slice(0, 10) ?? dayKey();
  let joinedDays = 1;
  try {
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(joined) && !Number.isNaN(parseDay(joined).getTime());
    joinedDays = Math.max(1, valid ? daysBetween(joined, dayKey()) + 1 : 1);
  } catch {
    joinedDays = 1;
  }
  const history = state.paths?.history ?? [];
  return {
    level: levelInfo(state.economy?.xp ?? 0).level,
    xp: state.economy?.xp ?? 0,
    total: completions.length,
    distinct: tasks.size,
    activeDays: days.size,
    longestStreak: Math.max(0, state.streak?.longest ?? 0),
    badges: Object.keys(state.badges ?? {}).length,
    badgesTotal: BADGES.length,
    bestWeek: Math.max(0, ...weekCounts.values()),
    focusMinutes: Math.max(0, state.focus?.minutes ?? 0),
    focusSessions: Math.max(0, state.focus?.sessions ?? 0),
    pathsCompleted: history.filter((run) => Boolean(run.finishedAt)).length,
    cards: new Set(Object.values(state.dailyCards ?? {})).size,
    joinedDays,
  };
}

function safeNumber(value: unknown, max = 1_000_000): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(max, Math.round(number)));
}

/** Sunucudan gelen kariyer alanlarını şüpheli değerlere karşı temizler. */
export function careerFromUnknown(value: unknown): CareerStats {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  return {
    level: safeNumber(source.level, 999),
    xp: safeNumber(source.xp, 100_000_000),
    total: safeNumber(source.total),
    distinct: safeNumber(source.distinct),
    activeDays: safeNumber(source.activeDays, 3660),
    longestStreak: safeNumber(source.longestStreak, 3660),
    badges: safeNumber(source.badges, BADGES.length),
    badgesTotal: BADGES.length,
    bestWeek: safeNumber(source.bestWeek, 1000),
    focusMinutes: safeNumber(source.focusMinutes, 1_000_000),
    focusSessions: safeNumber(source.focusSessions, 100_000),
    pathsCompleted: safeNumber(source.pathsCompleted, 1000),
    cards: safeNumber(source.cards, 52),
    joinedDays: safeNumber(source.joinedDays, 36_500),
  };
}
