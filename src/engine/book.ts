import type { AppState, CategoryId, Completion, MoodId } from '../types';
import { CATEGORIES } from '../data/tasks';
import { topYearWords, yearlyWrap } from './stats';

/** 0.17.0 · Kutu Kitabı: yılın kartpostallarını cihazda A5 bir anı kitabına çevirir. */
export const MAX_BOOK_MEMORIES = 48;

export type BookTemplateId = 'gece' | 'sade' | 'sicak';

export interface BookTemplate {
  id: BookTemplateId;
  name: string;
  hint: string;
  paper: string;
  ink: string;
  accent: string;
}

export const BOOK_TEMPLATES: BookTemplate[] = [
  { id: 'gece', name: 'Gece', hint: 'Tam sayfa fotoğraf, altın', paper: '#0b0910', ink: '#f4f1ea', accent: '#f5b942' },
  { id: 'sade', name: 'Sade', hint: 'Çerçeveli fotoğraf, krem', paper: '#f7f3ea', ink: '#1e1b17', accent: '#b45f3f' },
  { id: 'sicak', name: 'Sıcak', hint: 'Sıcak ton, italik yıl', paper: '#f3dfcf', ink: '#38241a', accent: '#9c4a2f' },
];

export interface BookOptions {
  photos: boolean;
  notes: boolean;
  audio: boolean;
}

export const DEFAULT_BOOK_OPTIONS: BookOptions = { photos: true, notes: true, audio: true };

export interface BookMemory {
  completionId: string;
  taskId: string;
  day: string;
  text: string;
  note: string | null;
  category: CategoryId;
  mood: MoodId | null;
  sparks: number;
  photo: boolean;
  audio: boolean;
  partial: boolean;
}

export interface BookChapter {
  index: number;
  title: string;
  range: string;
  memories: BookMemory[];
}

export type BookPage =
  | { kind: 'cover' }
  | { kind: 'intro' }
  | { kind: 'chapter'; chapter: BookChapter }
  | { kind: 'memory'; memory: BookMemory }
  | { kind: 'closing' };

export interface BookStats {
  total: number;
  activeDays: number;
  photos: number;
  notes: number;
  audio: number;
  selected: number;
  topCategory: CategoryId | null;
  topWords: string[];
}

export interface BookModel {
  year: number;
  title: string;
  author: string;
  stats: BookStats;
  chapters: BookChapter[];
  memories: BookMemory[];
  pages: BookPage[];
  oneLine: string;
  omitted: number;
}

const QUARTERS = [
  { title: 'Yılın ilk üç ayı', range: 'Ocak – Mart' },
  { title: 'Baharın ortası', range: 'Nisan – Haziran' },
  { title: 'Uzun günler', range: 'Temmuz – Eylül' },
  { title: 'Yılın kapanışı', range: 'Ekim – Aralık' },
];

function quarterOf(day: string): number {
  const month = Number(day.slice(5, 7));
  if (!Number.isFinite(month) || month < 1) return 0;
  return Math.min(3, Math.floor((month - 1) / 3));
}

function memoryFrom(completion: Completion, options: BookOptions): BookMemory {
  return {
    completionId: completion.id,
    taskId: completion.taskId,
    day: completion.day,
    text: completion.text,
    note: options.notes && completion.note?.trim() ? completion.note.trim() : null,
    category: completion.category,
    mood: completion.mood ?? null,
    sparks: completion.sparks,
    photo: options.photos && completion.hasPhoto,
    audio: options.audio && completion.hasAudio,
    partial: completion.partial,
  };
}

function scoreMemory(memory: BookMemory): number {
  let score = 0;
  if (memory.photo) score += 7;
  if (memory.note) score += 4;
  if (memory.audio) score += 4;
  if (memory.mood) score += 1.5;
  if (memory.partial) score -= 1;
  score += Math.min(2, memory.sparks / 30);
  return score;
}

/**
 * Yılın tamamını değil, kitaba en çok yakışan anları seçer: önce fotoğraf,
 * not ve ses; sonra his ve kıvılcım. Sıra kronolojiktir, kitap akışı bozulmaz.
 */
export function buildBook(
  state: AppState,
  year = new Date().getFullYear(),
  options: BookOptions = DEFAULT_BOOK_OPTIONS,
): BookModel {
  const prefix = String(year);
  const yearItems = state.completions
    .filter((completion) => completion.day.startsWith(prefix))
    .slice()
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));

  const displayMemories = yearItems.map((completion) => memoryFrom(completion, options));
  const displayById = new Map(displayMemories.map((memory) => [memory.completionId, memory]));
  // Seçim, kullanıcı fotoğraf/not/ses anahtarlarını kapatınca değişmesin:
  // puanlama her zaman tam içerik üzerinden yapılır, sayfaya yazılan ise seçime göre süzülür.
  const baseMemories = yearItems.map((completion) => memoryFrom(completion, DEFAULT_BOOK_OPTIONS));
  const mediumCount = baseMemories.filter((memory) => memory.photo || memory.note || memory.audio || memory.mood).length;
  // Hiç fotoğraf/not/ses yoksa bile tamamen boş bir kitap üretme: son anlar sayfa olsun.
  const candidatePool =
    mediumCount > 0
      ? baseMemories.filter((memory) => memory.photo || memory.note || memory.audio || memory.mood)
      : baseMemories.slice(-12);

  const selected = candidatePool
    .slice()
    .sort((a, b) => {
      const diff = scoreMemory(b) - scoreMemory(a);
      return diff !== 0 ? diff : a.day < b.day ? 1 : -1;
    })
    .slice(0, MAX_BOOK_MEMORIES)
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
    .map((memory) => displayById.get(memory.completionId) ?? memory);

  const chapters: BookChapter[] = QUARTERS.map((quarter, index) => ({
    index: index + 1,
    title: quarter.title,
    range: quarter.range,
    memories: selected.filter((memory) => quarterOf(memory.day) === index),
  })).filter((chapter) => chapter.memories.length > 0);

  const wrap = yearlyWrap(state, year);
  // Günlük yazıları kitaba girmez: kelimeler yalnızca kartpostal notlarından.
  const noteWords = topYearWords(yearItems.map((completion) => completion.note ?? ''));
  const pages: BookPage[] = [{ kind: 'cover' }];
  if (yearItems.length > 0) {
    pages.push({ kind: 'intro' });
    for (const chapter of chapters) {
      pages.push({ kind: 'chapter', chapter });
      for (const memory of chapter.memories) pages.push({ kind: 'memory', memory });
    }
    pages.push({ kind: 'closing' });
  }

  return {
    year,
    title: `${year} Kutucuk Kitabım`,
    author: state.profile.name.trim() || 'Senin',
    stats: {
      total: yearItems.length,
      activeDays: wrap.activeDays,
      photos: yearItems.filter((completion) => completion.hasPhoto).length,
      notes: yearItems.filter((completion) => Boolean(completion.note?.trim())).length,
      audio: yearItems.filter((completion) => completion.hasAudio).length,
      selected: selected.length,
      topCategory: wrap.topCategory,
      topWords: noteWords.map((item) => item.word),
    },
    chapters,
    memories: selected,
    pages,
    oneLine: wrap.oneLine,
    omitted: Math.max(0, candidatePool.length - selected.length),
  };
}

export function categoryName(category: CategoryId): string {
  return CATEGORIES[category]?.name ?? 'Küçük an';
}

/** Kitap altlığı için okunaklı tarih: 12 Mart 2026. */
export function bookDate(day: string): string {
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
}
