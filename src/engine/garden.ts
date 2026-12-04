import type { CategoryId, Completion } from '../types';

export const GARDEN_CATEGORIES: CategoryId[] = ['sosyal', 'beden', 'zihin', 'yaraticilik', 'iliski', 'gizem'];

export interface GardenPlant {
  category: CategoryId;
  count: number;
  /** 0 toprak, 1 filiz, 2 yaprak, 3 tomurcuk, 4 çiçek. */
  stage: 0 | 1 | 2 | 3 | 4;
}

export interface GardenState {
  plants: GardenPlant[];
  total: number;
  activeCategories: number;
  blooms: number;
  label: string;
}

const STAGE_LABELS = ['toprak', 'filiz', 'yaprak', 'tomurcuk', 'çiçek'];

export function gardenStage(count: number): GardenPlant['stage'] {
  if (count >= 10) return 4;
  if (count >= 6) return 3;
  if (count >= 3) return 2;
  if (count >= 1) return 1;
  return 0;
}

export function gardenStageLabel(stage: GardenPlant['stage']): string {
  return STAGE_LABELS[stage] ?? 'toprak';
}

/** Son `days` gündeki görevlere bakar; bahçe bir ceza değil, nazik bir iz. */
export function gardenState(completions: Completion[], days = 30, now = new Date()): GardenState {
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (days - 1));
  const recent = completions.filter((completion) => new Date(completion.at).getTime() >= cutoff.getTime());
  const plants = GARDEN_CATEGORIES.map((category) => {
    const count = recent.filter((completion) => completion.category === category).length;
    return { category, count, stage: gardenStage(count) };
  });
  const blooms = plants.filter((plant) => plant.stage === 4).length;
  const activeCategories = plants.filter((plant) => plant.count > 0).length;
  const label = blooms > 0
    ? `${blooms} çiçek açtı`
    : activeCategories > 0
      ? `${activeCategories} bitki büyüyor`
      : 'toprak dinleniyor';
  return { plants, total: recent.length, activeCategories, blooms, label };
}
