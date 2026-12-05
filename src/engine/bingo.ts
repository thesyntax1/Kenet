import type { AppState, CategoryId, Completion } from '../types';
import { CATEGORIES, CATEGORY_ORDER } from '../data/tasks';
import { addDays, dayKey, formatDateTR, weekStartKey } from '../lib/date';

export type BingoMetric =
  | 'tasks'
  | 'category'
  | 'photo'
  | 'audio'
  | 'journal'
  | 'mood'
  | 'focus'
  | 'path'
  | 'card'
  | 'days';

export interface BingoCell {
  index: number;
  id: string;
  title: string;
  hint: string;
  target: number;
  value: number;
  done: boolean;
  free?: boolean;
  metric: BingoMetric;
  category?: CategoryId;
}

export interface BingoLineDef {
  id: string;
  name: string;
  cells: number[];
}

export interface BingoLine extends BingoLineDef {
  done: boolean;
}

export interface BingoBoard {
  weekKey: string;
  range: string;
  cells: BingoCell[];
  lines: BingoLine[];
  doneLines: number;
  full: boolean;
}

export const BINGO_LINE_REWARD = 25;
export const BINGO_FULL_REWARD = 75;

export const BINGO_LINES: BingoLineDef[] = [
  { id: 'ust', name: 'Üst sıra', cells: [0, 1, 2] },
  { id: 'orta', name: 'Orta sıra', cells: [3, 4, 5] },
  { id: 'alt', name: 'Alt sıra', cells: [6, 7, 8] },
  { id: 'sol', name: 'Sol sütun', cells: [0, 3, 6] },
  { id: 'orta-sutun', name: 'Orta sütun', cells: [1, 4, 7] },
  { id: 'sag', name: 'Sağ sütun', cells: [2, 5, 8] },
  { id: 'capraz', name: 'Çapraz', cells: [0, 4, 8] },
  { id: 'ters-capraz', name: 'Ters çapraz', cells: [2, 4, 6] },
];

function weekHash(weekKey: string): number {
  let hash = 7;
  for (let i = 0; i < weekKey.length; i += 1) hash = (hash * 31 + weekKey.charCodeAt(i)) % 9973;
  return hash;
}

function categoryTitle(category: CategoryId): string {
  return `${CATEGORIES[category].short} görevi`;
}

function categoryHint(category: CategoryId): string {
  return `Bu hafta bir ${CATEGORIES[category].name.toLocaleLowerCase('tr')} görevi tamamla.`;
}

export function bingoBoard(state: AppState, now = new Date()): BingoBoard {
  const weekKey = weekStartKey(dayKey(now));
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekKey, index));
  const daySet = new Set(days);
  const completions = state.completions.filter((completion) => daySet.has(completion.day));
  const countCategory = (category: CategoryId) => completions.filter((completion) => completion.category === category).length;
  const hash = weekHash(weekKey);

  const categoryA = CATEGORY_ORDER[hash % CATEGORY_ORDER.length];
  let categoryB = CATEGORY_ORDER[(hash + 2) % CATEGORY_ORDER.length];
  if (categoryB === categoryA) categoryB = CATEGORY_ORDER[(CATEGORY_ORDER.indexOf(categoryA) + 1) % CATEGORY_ORDER.length];

  const mediaPhoto = hash % 2 === 0;
  const mediaValue = mediaPhoto
    ? completions.filter((completion) => completion.hasPhoto).length
    : completions.filter((completion) => completion.hasAudio).length;

  const journalCount = state.journal.filter((entry) => daySet.has(entry.day)).length;
  const moodCount = days.filter((day) => Boolean(state.moodsByDay[day])).length;
  const focusCount = (state.focusLog ?? []).filter((session) => daySet.has(session.day)).length;
  const pathSteps = [...(state.paths?.history ?? []), ...(state.paths?.active ? [state.paths.active] : [])]
    .reduce((sum, run) => sum + run.completed.filter((step) => daySet.has(step.day)).length, 0);
  const cardCount = Object.keys(state.dailyCards ?? {}).filter((day) => daySet.has(day)).length;
  const taskCount = completions.length;
  const activeDays = new Set(completions.map((completion) => completion.day)).size;

  const fifthMetric = hash % 2 === 0 ? 'journal' : 'mood';
  const eighthMetric = (['focus', 'path', 'card'] as const)[hash % 3];

  const cells: BingoCell[] = [
    { index: 0, id: 'bir-gorev', title: 'Bir görev', hint: 'Bu hafta bir görev tamamla.', target: 1, value: taskCount, done: taskCount >= 1, metric: 'tasks' },
    { index: 1, id: `kategori-${categoryA}`, title: categoryTitle(categoryA), hint: categoryHint(categoryA), target: 1, value: countCategory(categoryA), done: countCategory(categoryA) >= 1, metric: 'category', category: categoryA },
    { index: 2, id: `kategori-${categoryB}`, title: categoryTitle(categoryB), hint: categoryHint(categoryB), target: 1, value: countCategory(categoryB), done: countCategory(categoryB) >= 1, metric: 'category', category: categoryB },
    {
      index: 3,
      id: mediaPhoto ? 'fotograf' : 'ses',
      title: mediaPhoto ? 'Fotoğraflı görev' : 'Sesli görev',
      hint: mediaPhoto ? 'Bir fotoğraf eklediğin görev tamamla.' : 'Bir ses kaydı eklediğin görev tamamla.',
      target: 1,
      value: mediaValue,
      done: mediaValue >= 1,
      metric: mediaPhoto ? 'photo' : 'audio',
    },
    { index: 4, id: 'merkez', title: 'Nefes al', hint: 'Merkez hediye.', target: 1, value: 1, done: true, free: true, metric: 'tasks' },
    {
      index: 5,
      id: fifthMetric === 'journal' ? 'gunluk' : 'duygu',
      title: fifthMetric === 'journal' ? 'Günlüğe bir not' : 'İki gün duygu',
      hint: fifthMetric === 'journal' ? 'Bu hafta günlüğe bir not bırak.' : 'İki ayrı gün duygu işaretle.',
      target: fifthMetric === 'journal' ? 1 : 2,
      value: fifthMetric === 'journal' ? journalCount : moodCount,
      done: (fifthMetric === 'journal' ? journalCount : moodCount) >= (fifthMetric === 'journal' ? 1 : 2),
      metric: fifthMetric,
    },
    { index: 6, id: 'uc-gun', title: 'Üç ayrı gün', hint: 'Haftanın üç gününde bir görev yap.', target: 3, value: activeDays, done: activeDays >= 3, metric: 'days' },
    {
      index: 7,
      id: eighthMetric === 'focus' ? 'odak' : eighthMetric === 'path' ? 'yol' : 'kart',
      title: eighthMetric === 'focus' ? 'Bir odak oturumu' : eighthMetric === 'path' ? 'Bir yol adımı' : 'Bir günün kartı',
      hint: eighthMetric === 'focus' ? 'Odak sayacını bir kez bitir.' : eighthMetric === 'path' ? 'Bir yol adımı tamamla.' : 'Günün kartını bir kez çek.',
      target: 1,
      value: eighthMetric === 'focus' ? focusCount : eighthMetric === 'path' ? pathSteps : cardCount,
      done: (eighthMetric === 'focus' ? focusCount : eighthMetric === 'path' ? pathSteps : cardCount) >= 1,
      metric: eighthMetric,
    },
    { index: 8, id: 'uc-gorev', title: 'Üç görev', hint: 'Bu hafta üç görev tamamla.', target: 3, value: taskCount, done: taskCount >= 3, metric: 'tasks' },
  ];

  const lines = BINGO_LINES.map((line) => ({ ...line, done: line.cells.every((index) => cells[index]?.done) }));
  return {
    weekKey,
    range: `${formatDateTR(weekKey)} – ${formatDateTR(addDays(weekKey, 6))}`,
    cells,
    lines,
    doneLines: lines.filter((line) => line.done).length,
    full: cells.every((cell) => cell.done),
  };
}

export function bingoClaimable(board: BingoBoard, claims: string[]): BingoLine[] {
  return board.lines.filter((line) => line.done && !claims.includes(line.id));
}

export function bingoReward(lines: number, fullNew: boolean): number {
  return lines * BINGO_LINE_REWARD + (fullNew ? BINGO_FULL_REWARD : 0);
}

/** Test ve hikâye ekranları için: haftanın ilk gününe göre tamamlanan görevler. */
export function completionsOfWeek(completions: Completion[], weekKey: string): Completion[] {
  const days = new Set(Array.from({ length: 7 }, (_, index) => addDays(weekKey, index)));
  return completions.filter((completion) => days.has(completion.day));
}
