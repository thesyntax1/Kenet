import { LEVEL_REWARDS, levelFromXp, levelInfo } from '../data/levels';
import type { Rarity, Task } from '../types';
import { clamp } from './rng';

export const RARITY_BONUS: Record<Rarity, number> = { yaygin: 0, nadir: 8, efsane: 20, gizli: 14 };

export interface CompletionReward {
  sparks: number;
  xp: number;
  base: number;
  rarityBonus: number;
  streakBonus: number;
  partialFactor: number;
}

export function completionReward(params: {
  task: Task;
  rarity: Rarity;
  streak: number;
  hasPhoto?: boolean;
  hasAudio?: boolean;
  partial?: boolean;
}): CompletionReward {
  const base = 8 + params.task.difficulty * 3;
  const rarityBonus = RARITY_BONUS[params.rarity];
  const streakBonus = Math.min(12, Math.floor(params.streak / 3) * 2);
  const mediaBonus = (params.hasPhoto ? 2 : 0) + (params.hasAudio ? 1 : 0);
  const partialFactor = params.partial ? 0.4 : 1;
  const sparks = Math.round((base + rarityBonus + streakBonus + mediaBonus) * partialFactor);
  const xp = Math.round((18 + params.task.difficulty * 12 + rarityBonus * 2) * partialFactor);
  return { sparks, xp, base, rarityBonus, streakBonus, partialFactor };
}

export interface LevelUpReward {
  level: number;
  label: string;
  sparks: number;
  freeze: number;
  theme?: string;
}

export function rewardsBetween(oldXp: number, newXp: number): { levels: number[]; rewards: LevelUpReward[]; level: number } {
  const from = levelFromXp(oldXp);
  const to = levelFromXp(newXp);
  const rewards: LevelUpReward[] = [];
  const levels: number[] = [];
  for (let l = from + 1; l <= to; l += 1) {
    levels.push(l);
    for (const r of LEVEL_REWARDS.filter((item) => item.level === l)) {
      rewards.push({ level: l, label: r.label, sparks: r.sparks ?? 0, freeze: r.freeze ?? 0, theme: r.theme });
    }
  }
  // Seviye atlayışı kutlaması: her yeni seviye için kıvılcım
  for (const l of levels) {
    if (!rewards.some((r) => r.level === l)) {
      rewards.push({ level: l, label: 'Yeni seviye', sparks: 10 + l * 2, freeze: 0 });
    }
  }
  return { levels, rewards, level: to };
}

export function levelProgress(xp: number) {
  return levelInfo(xp);
}

export function streakMultiplier(streak: number): number {
  return 1 + Math.min(0.5, streak * 0.02);
}

export function healthScore(params: { completionRate: number; streak: number; variety: number }): number {
  return clamp(Math.round(params.completionRate * 60 + Math.min(20, params.streak) + params.variety * 20), 0, 100);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('tr-TR').format(n);
}
