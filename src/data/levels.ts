export interface LevelInfo {
  level: number;
  title: string;
  tier: string;
  xp: number;
  threshold: number;
  nextAt: number;
  progress: number;
}

const TIERS: { from: number; to: number; name: string }[] = [
  { from: 1, to: 5, name: 'Meraklı' },
  { from: 6, to: 10, name: 'Kâşif' },
  { from: 11, to: 15, name: 'Kıvılcım' },
  { from: 16, to: 20, name: 'Alev' },
  { from: 21, to: 25, name: 'Kutu Ustası' },
  { from: 26, to: 30, name: 'Gizem Avcısı' },
  { from: 31, to: 35, name: 'Yıldız Toplayıcı' },
  { from: 36, to: 40, name: 'Kutup Yıldızı' },
  { from: 41, to: 45, name: 'Efsane Koleksiyoncu' },
  { from: 46, to: 50, name: 'Kutu Efsanesi' },
];

export const MAX_LEVEL = 50;

/** Seviye eşikleri: yumuşak başlangıç, sonra istikrarlı bir eğri. */
export function thresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(48 * Math.pow(level - 1, 1.55));
}

export function levelFromXp(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xp >= thresholdForLevel(level + 1)) level += 1;
  return level;
}

export function levelInfo(xp: number): LevelInfo {
  const level = levelFromXp(xp);
  const threshold = thresholdForLevel(level);
  const nextAt = level >= MAX_LEVEL ? threshold : thresholdForLevel(level + 1);
  const span = Math.max(1, nextAt - threshold);
  const tier = TIERS.find((t) => level >= t.from && level <= t.to) ?? TIERS[0];
  return {
    level,
    title: level >= MAX_LEVEL ? 'Kutu Efsanesi' : `${tier.name} ${romanWithinTier(level, tier.from)}`,
    tier: tier.name,
    xp,
    threshold,
    nextAt,
    progress: level >= MAX_LEVEL ? 1 : Math.min(1, (xp - threshold) / span),
  };
}

function romanWithinTier(level: number, from: number): string {
  return ['I', 'II', 'III', 'IV', 'V'][Math.min(4, level - from)] ?? 'I';
}

export const LEVEL_REWARDS: { level: number; label: string; sparks?: number; freeze?: number; theme?: string; badge?: string }[] = [
  { level: 2, label: 'İlk seviye kutlaması', sparks: 25 },
  { level: 3, label: 'Yeni kutu sesi', sparks: 15 },
  { level: 5, label: 'Seri dondurma hakkı', freeze: 1 },
  { level: 7, label: 'Şeftali Şafağı teması', theme: 'seftali' },
  { level: 10, label: 'Koleksiyoncu çerçevesi', sparks: 50 },
  { level: 12, label: 'Seri dondurma hakkı', freeze: 1 },
  { level: 15, label: 'Okyanus teması', theme: 'okyanus' },
  { level: 20, label: 'Efsane kutu hakkı', sparks: 80 },
  { level: 25, label: 'Kozmos teması', theme: 'kozmos' },
  { level: 30, label: 'Seri dondurma hakkı', freeze: 2 },
  { level: 40, label: 'Kadife tema', theme: 'kadife' },
  { level: 50, label: 'Kutup Yıldızı çerçevesi', sparks: 250 },
];

export function rewardsForLevel(level: number) {
  return LEVEL_REWARDS.filter((r) => r.level === level);
}
