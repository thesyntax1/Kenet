import type { Task } from '../types';

/** 10 dakikalık yürüyüş ≈ 1.200 adım. Daha düşük eşik, hareketi kaçırmamak için. */
export const HEALTH_STEP_TARGET = 1200;

/** Sağlık verisiyle doğrulanabilen görevler: beden kategorisindeki hareket görevleri. */
export function isHealthVerifiableTask(task: Task | null | undefined): boolean {
  if (!task || task.category !== 'beden') return false;
  return task.sub === 'hareket' || /yürü|adım|hareket|dışarı/i.test(task.text);
}

export function healthVerifiesTask(task: Task | null | undefined, steps: number | null | undefined): boolean {
  return isHealthVerifiableTask(task) && (steps ?? 0) >= HEALTH_STEP_TARGET;
}

export function stepProgress(steps: number | null | undefined): number {
  return Math.max(0, Math.min(1, (steps ?? 0) / HEALTH_STEP_TARGET));
}

export function sleepLabel(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return '—';
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (!hours) return `${rest} dk`;
  return `${hours} sa ${rest} dk`;
}
