import { addDays, dayKey, daysBetween, weekStartKey } from '../lib/date';
import type { StreakState } from '../types';

export interface StreakUpdate {
  streak: StreakState;
  usedFreeze: boolean;
  comeback: boolean;
  reset: boolean;
  skipped: boolean;
}

export function refillMonthlyFreezes(streak: StreakState, today: string, premium: boolean): StreakState {
  const month = today.slice(0, 7);
  if (streak.freezeMonth === month) return streak;
  const allowance = premium ? 3 : 1;
  return {
    ...streak,
    freezeMonth: month,
    freezes: Math.max(streak.freezes, allowance),
  };
}

/**
 * Seri güncellemesi. Ceza yok: dondurma hakkı varsa sessizce kullanılır,
 * esnek modda haftada bir gün izin sayılır, yoksa seri 1'den yeniden başlar.
 */
export function applyCompletion(streak: StreakState, today: string, options: { flexible: boolean; premium: boolean }): StreakUpdate {
  const base = refillMonthlyFreezes(streak, today, options.premium);
  if (base.lastCompleted === today) {
    return { streak: base, usedFreeze: false, comeback: false, reset: false, skipped: false };
  }
  if (!base.lastCompleted) {
    const next = { ...base, current: 1, longest: Math.max(1, base.longest), lastCompleted: today };
    return { streak: next, usedFreeze: false, comeback: false, reset: false, skipped: false };
  }
  const gap = daysBetween(base.lastCompleted, today);
  if (gap <= 0) {
    return { streak: { ...base, lastCompleted: today }, usedFreeze: false, comeback: false, reset: false, skipped: false };
  }
  if (gap === 1) {
    const current = base.current + 1;
    return {
      streak: { ...base, current, longest: Math.max(base.longest, current), lastCompleted: today },
      usedFreeze: false,
      comeback: false,
      reset: false,
      skipped: false,
    };
  }
  const missed = gap - 1;
  // Esnek mod: haftada bir gün izin.
  const currentWeek = weekStartKey(today);
  const canSkip = options.flexible && missed === 1 && base.skipUsedWeek !== currentWeek;
  if (canSkip) {
    const current = base.current + 1;
    return {
      streak: {
        ...base,
        current,
        longest: Math.max(base.longest, current),
        lastCompleted: today,
        skipUsedWeek: currentWeek,
      },
      usedFreeze: false,
      comeback: false,
      reset: false,
      skipped: true,
    };
  }
  if (base.freezes >= missed && missed <= 2) {
    const current = base.current + 1;
    return {
      streak: {
        ...base,
        current,
        freezes: base.freezes - missed,
        longest: Math.max(base.longest, current),
        lastCompleted: today,
      },
      usedFreeze: true,
      comeback: false,
      reset: false,
      skipped: false,
    };
  }
  return {
    streak: { ...base, current: 1, lastCompleted: today },
    usedFreeze: false,
    comeback: gap >= 7,
    reset: true,
    skipped: false,
  };
}

export function streakAtRisk(streak: StreakState, now: Date = new Date()): boolean {
  if (!streak.lastCompleted) return false;
  if (streak.lastCompleted === dayKey(now)) return false;
  return now.getHours() >= 20;
}

export function nextStreakMilestone(current: number): number {
  const milestones = [3, 7, 14, 30, 60, 100, 365];
  return milestones.find((m) => m > current) ?? current + 100;
}

export function isComebackGap(lastCompleted: string | null, today: string): boolean {
  return Boolean(lastCompleted) && daysBetween(lastCompleted as string, today) >= 7;
}

export function yesterdayKey(today = dayKey()): string {
  return addDays(today, -1);
}
