import type { AppState, CategoryId } from '../types';
import { CATEGORIES } from '../data/tasks';
import { weekStartKey } from '../lib/date';

export interface CareerRecords {
  bestDay: { day: string; count: number } | null;
  bestWeek: { week: string; count: number } | null;
  topCategory: { id: CategoryId; label: string; count: number } | null;
  longestFocus: number;
  activeCategories: number;
}

export interface CareerMilestone {
  target: number;
  remaining: number;
  progress: number;
  label: string;
}

const MILESTONES = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000];

/** Cihazdaki tamamlamalardan kişisel rekorlar; hiçbiri yarış veya ceza değil. */
export function careerRecords(state: AppState): CareerRecords {
  const days = new Map<string, number>();
  const weeks = new Map<string, number>();
  const categories = new Map<CategoryId, number>();
  for (const completion of state.completions ?? []) {
    days.set(completion.day, (days.get(completion.day) ?? 0) + 1);
    const week = weekStartKey(completion.day);
    weeks.set(week, (weeks.get(week) ?? 0) + 1);
    categories.set(completion.category, (categories.get(completion.category) ?? 0) + 1);
  }

  let bestDay: CareerRecords['bestDay'] = null;
  for (const [day, count] of days) {
    if (!bestDay || count > bestDay.count) bestDay = { day, count };
  }
  let bestWeek: CareerRecords['bestWeek'] = null;
  for (const [week, count] of weeks) {
    if (!bestWeek || count > bestWeek.count) bestWeek = { week, count };
  }
  let topCategory: CareerRecords['topCategory'] = null;
  for (const [id, count] of categories) {
    if (!topCategory || count > topCategory.count) {
      topCategory = { id, label: CATEGORIES[id]?.short ?? id, count };
    }
  }
  const longestFocus = Math.max(0, ...(state.focusLog ?? []).map((session) => session.minutes || 0));

  return {
    bestDay,
    bestWeek,
    topCategory,
    longestFocus,
    activeCategories: categories.size,
  };
}

/** Bir sonraki yumuşak eşik; tüm eşikler aşıldıysa null. */
export function nextCareerMilestone(total: number): CareerMilestone | null {
  const safeTotal = Math.max(0, Math.floor(total));
  const target = MILESTONES.find((value) => value > safeTotal);
  if (!target) return null;
  return {
    target,
    remaining: target - safeTotal,
    progress: Math.min(1, safeTotal / target),
    label: `${target} görev`,
  };
}
