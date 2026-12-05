import type { BadgeStats } from '../data/badges';
import { BADGES } from '../data/badges';
import { CATEGORIES, CATEGORY_ORDER } from '../data/tasks';
import { MOOD_BY_ID } from '../data/moods';
import { addDays, dayKey, daysBetween, monthLabel, weekStartKey } from '../lib/date';
import { gardenState } from './garden';
import type { AppState, CategoryId, Completion, MoodId } from '../types';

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
  const pathRuns = [...(state.paths?.history ?? []), ...(state.paths?.active ? [state.paths.active] : [])];
  const pathSteps = pathRuns.reduce((sum, run) => sum + run.completed.length, 0);
  const weekend = completions.filter((c) => {
    const day = new Date(c.at).getDay();
    return day === 0 || day === 6;
  }).length;
  const subs = new Set(completions.map((c) => c.sub).filter(Boolean)).size;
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
    breaths: state.breaths?.length ?? 0,
    focusMinutes: state.focus?.minutes ?? 0,
    weeklyGoals: state.weeklyGoalClaims?.length ?? 0,
    memories: completions.filter((c) => Boolean(c.note?.trim()) || Boolean(c.mood)).length,
    friends: state.socialMeta?.friends ?? 0,
    clan: Boolean(state.socialMeta?.clan),
    clanOwner: Boolean(state.socialMeta?.clanOwner),
    kindness: completions.filter((c) => c.sub === 'nezaket' || c.sub === 'aile').length,
    mystery: byCategory.gizem ?? 0,
    freezesUsed: 0,
    returnedAfterBreak: returnedAfterBreak(completions),
    perfectWeeks: perfectWeeks(completions),
    rituals: state.ritualClaims?.length ?? 0,
    seasons: state.seasonClaims?.length ?? 0,
    pathSteps,
    pathsFinished: state.paths?.history?.length ?? 0,
    reviews: state.reviews?.length ?? 0,
    focusSessions: Math.max(state.focusLog?.length ?? 0, state.focus?.sessions ?? 0),
    longestFocus: (state.focusLog ?? []).reduce((max, item) => Math.max(max, item.minutes), 0),
    journalEntries: state.journal?.length ?? 0,
    subs,
    weekend,
    cardsDrawn: new Set(Object.values(state.dailyCards ?? {})).size,
    cardsSaved: state.savedCards?.length ?? 0,
    capsules: state.capsules?.length ?? 0,
    capsulesOpened: (state.capsules ?? []).filter((capsule) => Boolean(capsule.openedAt)).length,
    gardenBlooms: gardenState(completions).blooms,
    bingoLines: Object.values(state.bingoClaims ?? {}).flat().filter((id) => id !== 'tam').length,
    bingoFull: Object.values(state.bingoClaims ?? {}).some((claims) => claims.includes('tam')),
    lanternNights: state.lanternNights?.length ?? 0,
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
    bestDay: weekItems.length ? days.slice().sort((a, b) => b.count - a.count)[0]?.key ?? null : null,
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

/* ------------------------------------------------------------------ *
 * Duygu, ısı haritası ve yıllık özet
 * ------------------------------------------------------------------ */

export function moodCounts(completions: Completion[]): Partial<Record<MoodId, number>> {
  const counts: Partial<Record<MoodId, number>> = {};
  for (const c of completions) {
    if (!c.mood) continue;
    counts[c.mood] = (counts[c.mood] ?? 0) + 1;
  }
  return counts;
}

export function moodAverage(completions: Completion[]): number | null {
  const scored = completions.filter((c) => c.mood);
  if (!scored.length) return null;
  const total = scored.reduce((sum, c) => sum + (MOOD_BY_ID[c.mood as MoodId]?.score ?? 3), 0);
  return Math.round((total / scored.length) * 10) / 10;
}

export interface HeatDay {
  key: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

/**
 * Son N haftanın ısı haritası. Sütunlar haftalar (en yenisi sonda),
 * satırlar pazartesi→pazar. Seviye 0–4 arasıdır; 4+ görev aynı gün.
 */
export function heatmap(completions: Completion[], weeks = 12, reference: Date = new Date()): HeatDay[][] {
  const byDay = new Map<string, number>();
  for (const c of completions) byDay.set(c.day, (byDay.get(c.day) ?? 0) + 1);
  const currentWeekStart = weekStartKey(dayKey(reference));
  const columns: HeatDay[][] = [];
  for (let w = weeks - 1; w >= 0; w -= 1) {
    const start = addDays(currentWeekStart, -7 * w);
    const column: HeatDay[] = [];
    for (let d = 0; d < 7; d += 1) {
      const key = addDays(start, d);
      const count = byDay.get(key) ?? 0;
      const level: HeatDay['level'] = count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4;
      column.push({ key, count, level });
    }
    columns.push(column);
  }
  return columns;
}

export interface YearlyWrap {
  year: number;
  total: number;
  activeDays: number;
  sparks: number;
  xp: number;
  photos: number;
  notes: number;
  journalEntries: number;
  distinctTasks: number;
  byCategory: Record<CategoryId, number>;
  topCategory: CategoryId | null;
  months: { month: number; label: string; count: number }[];
  bestMonth: { month: number; label: string; count: number } | null;
  longestStreak: number;
  badges: number;
  challenges: number;
  favoritesCount: number;
  moods: Partial<Record<MoodId, number>>;
  moodAverage: number | null;
  topMood: MoodId | null;
  favoriteTask: string | null;
  firstDay: string | null;
  lastDay: string | null;
  activeWeeks: number;
  oneLine: string;
  /** Yalnızca cihazdaki not ve günlüklerden çıkarılan yılın kelimeleri. */
  topWords: { word: string; count: number }[];
  previousTotal: number;
  change: number | null;
}

const STOP_WORDS = new Set([
  'ama','ancak','artık','aslında','az','bazen','bazı','belki','ben','beni','benim','bir','biraz','birçok','bu','buna','bunu','bunun','çok','çünkü','da','daha','de','değil','diye','en','gibi','hem','her','hiç','için','ile','ise','kadar','ki','kim','mi','mu','nasıl','ne','neden','nerede','o','olarak','olan','oldu','olduğu','onu','onun','öyle','şey','şeyi','şu','ve','veya','ya','yani','yine','zaten','birşey','kendi','sadece','hep','bile','üzerine','sonra','önce','bugün','dün','yarın','görev','kutu','kutucuk','küçük','yaptım','oldı','oldu','ettim','çok'
]);

/** Türkçe harfleri koruyarak yılın en sık kelimelerini çıkarır; ağ yok, yalnızca cihaz. */
export function topYearWords(texts: string[], limit = 3): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const raw of text.toLocaleLowerCase('tr-TR').split(/[^a-zçğıöşüâîû]+/i)) {
      const word = raw.trim();
      if (word.length < 4 || STOP_WORDS.has(word)) continue;
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'))
    .slice(0, limit)
    .map(([word, count]) => ({ word, count }));
}


export function yearlyWrap(state: AppState, year = new Date().getFullYear()): YearlyWrap {
  const prefix = String(year);
  const items = state.completions.filter((c) => c.day.startsWith(prefix)).slice().sort((a, b) => (a.at < b.at ? -1 : 1));
  const byCategory = countByCategory(items);
  const sortedCats = (Object.entries(byCategory) as [CategoryId, number][]).sort((a, b) => b[1] - a[1]);
  const topCategory = sortedCats[0] && sortedCats[0][1] > 0 ? sortedCats[0][0] : null;
  const months = Array.from({ length: 12 }, (_, month) => ({
    month,
    label: monthLabel(month),
    count: items.filter((c) => Number(c.day.slice(5, 7)) === month + 1).length,
  }));
  const best = months.reduce<{ month: number; label: string; count: number } | null>(
    (acc, m) => (m.count > (acc?.count ?? 0) ? m : acc),
    null,
  );
  const moods = moodCounts(items);
  const topMood = (Object.entries(moods) as [MoodId, number][]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const taskCounter = new Map<string, { text: string; count: number }>();
  for (const c of items) {
    const entry = taskCounter.get(c.taskId) ?? { text: c.text, count: 0 };
    entry.count += 1;
    taskCounter.set(c.taskId, entry);
  }
  const favorite = [...taskCounter.values()].sort((a, b) => b.count - a.count)[0] ?? null;
  const weeksActive = new Set(items.map((c) => weekStartKey(c.day))).size;
  const activeDays = new Set(items.map((c) => c.day)).size;
  const badges = Object.values(state.badges).filter((iso) => iso.startsWith(prefix)).length;
  const journalEntries = state.journal.filter((entry) => entry.day.startsWith(prefix)).length;
  const challenges = Object.values(state.challenges).filter((c) => c.done && (c.at ?? '').startsWith(prefix)).length;
  const topCategoryName = topCategory ? CATEGORIES[topCategory].name : null;
  const yearTexts = [
    ...items.map((item) => item.note ?? ''),
    ...state.journal.filter((entry) => entry.day.startsWith(prefix)).map((entry) => entry.text),
  ].filter(Boolean);
  const topWords = topYearWords(yearTexts);
  const previousTotal = state.completions.filter((c) => c.day.startsWith(String(year - 1))).length;
  const change = previousTotal > 0 ? Math.round(((items.length - previousTotal) / previousTotal) * 100) : null;

  let oneLine: string;
  if (!items.length) {
    oneLine = 'Bu yıl henüz bir kartpostal yok. İlk küçük adım için hâlâ zaman var.';
  } else if (items.length < 5) {
    oneLine = `${items.length} küçük cesaret. Az ama gerçek; başlangıçlar böyle görünür.`;
  } else if (topCategoryName) {
    oneLine = `Bu yıl en çok “${topCategoryName.toLowerCase()}” tarafında cesaret topladın: ${items.length} kartpostal, ${activeDays} gün.`;
  } else {
    oneLine = `${items.length} kartpostal, ${activeDays} gün. Küçük şeyler birikti.`;
  }

  return {
    year,
    total: items.length,
    activeDays,
    sparks: items.reduce((sum, c) => sum + c.sparks, 0),
    xp: items.reduce((sum, c) => sum + c.xp, 0),
    photos: items.filter((c) => c.hasPhoto).length,
    notes: items.filter((c) => Boolean(c.note?.trim())).length,
    journalEntries,
    distinctTasks: new Set(items.map((c) => c.taskId)).size,
    byCategory,
    topCategory,
    months,
    bestMonth: best && best.count > 0 ? best : null,
    longestStreak: Math.max(state.streak.longest, state.streak.current),
    badges,
    challenges,
    favoritesCount: state.favorites.length,
    moods,
    moodAverage: moodAverage(items),
    topMood,
    favoriteTask: favorite?.text ?? null,
    firstDay: items[0]?.day ?? null,
    lastDay: items[items.length - 1]?.day ?? null,
    activeWeeks: weeksActive,
    oneLine,
    topWords,
    previousTotal,
    change,
  };
}

/**
 * 0.15.0 · "Bu hafta 4 sosyal, 2 beden görevi yaptın." cümlesi.
 * Sıfır günlerde suçlayıcı olmayan tek cümlelik bir davet döner.
 */
export function categorySentence(
  byCategory: Partial<Record<CategoryId, number>>,
  period: 'hafta' | 'ay' = 'hafta',
): string {
  const entries = (Object.entries(byCategory) as [CategoryId, number][])
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);
  const label = period === 'hafta' ? 'Bu hafta' : 'Bu ay';
  if (!entries.length) return `${label} henüz bir görev yok. Küçük bir adım yeter.`;
  const parts = entries
    .slice(0, 3)
    .map(([id, count]) => `${count} ${CATEGORIES[id].short.toLocaleLowerCase('tr')}`);
  const extra = entries.length > 3 ? ` ve ${entries.length - 3} kategori daha` : '';
  return `${label} ${parts.join(', ')} görevi yaptın${extra}.`;
}
