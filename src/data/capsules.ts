import { dayKey, daysBetween } from '../lib/date';

/** 0.22.0 · Kapsülün açılma seçenekleri: kısa, orta, uzun ve bir yıl. */
export const CAPSULE_DAY_OPTIONS = [7, 30, 90, 365] as const;
export type CapsuleDays = (typeof CAPSULE_DAY_OPTIONS)[number];

export function capsuleDaysLeft(openAt: string, today = dayKey()): number {
  return Math.max(0, daysBetween(today, openAt));
}

export function isCapsuleReady(openAt: string, today = dayKey()): boolean {
  return capsuleDaysLeft(openAt, today) === 0;
}

export function capsuleCountdown(openAt: string, today = dayKey()): string {
  const left = capsuleDaysLeft(openAt, today);
  if (left === 0) return 'bugün açılabilir';
  if (left === 1) return 'yarın açılır';
  return `${left} gün kaldı`;
}
