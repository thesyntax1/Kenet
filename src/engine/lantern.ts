import type { AppState, CategoryId, Completion, JournalEntry, MoodId, TimeCapsule } from '../types';
import { CATEGORIES } from '../data/tasks';
import { promptById } from '../data/journal';
import { addDays, dayKey, daysBetween, formatDateTR } from '../lib/date';

/** Fener yalnızca bir haftadan eski anılara bakar; bugünün notu yarın anı olmaz. */
export const LANTERN_MIN_AGE = 7;
export const LANTERN_REWARD = 5;

export type LanternKind = 'gorev' | 'gunluk' | 'kapsul';

export interface LanternMemory {
  id: string;
  kind: LanternKind;
  day: string;
  title: string;
  body: string;
  category?: CategoryId;
  mood?: MoodId;
  hasPhoto: boolean;
  relative: string;
  completion?: Completion;
  journal?: JournalEntry;
  capsule?: TimeCapsule;
}

function hashDay(key: string): number {
  let hash = 11;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 37 + key.charCodeAt(i)) % 10007;
  return hash;
}

/** "12 gün önce", "3 hafta önce", "geçen yıl" gibi yumuşak bir zaman etiketi. */
export function relativeDayLabel(day: string, now = new Date()): string {
  const diff = daysBetween(day, dayKey(now));
  if (diff <= 0) return 'bugün';
  if (diff === 1) return 'dün';
  if (diff < 7) return `${diff} gün önce`;
  if (diff < 30) {
    const weeks = Math.floor(diff / 7);
    return `${weeks} hafta önce`;
  }
  if (diff < 365) {
    const months = Math.floor(diff / 30);
    return `${months} ay önce`;
  }
  const years = Math.floor(diff / 365);
  return years <= 1 ? 'geçen yıl' : `${years} yıl önce`;
}

function completionMemory(completion: Completion, now: Date): LanternMemory {
  return {
    id: `gorev-${completion.id}`,
    kind: 'gorev',
    day: completion.day,
    title: completion.text,
    body: completion.note?.trim() ?? '',
    category: completion.category,
    mood: completion.mood,
    hasPhoto: completion.hasPhoto,
    relative: relativeDayLabel(completion.day, now),
    completion,
  };
}

function journalMemory(entry: JournalEntry, now: Date): LanternMemory {
  const prompt = promptById(entry.promptId);
  return {
    id: `gunluk-${entry.id}`,
    kind: 'gunluk',
    day: entry.day,
    title: prompt?.text ?? 'Günlükten bir not',
    body: entry.text.trim(),
    mood: entry.mood,
    hasPhoto: false,
    relative: relativeDayLabel(entry.day, now),
    journal: entry,
  };
}

function capsuleMemory(capsule: TimeCapsule, now: Date): LanternMemory {
  const day = capsule.openedAt?.slice(0, 10) ?? capsule.openAt;
  return {
    id: `kapsul-${capsule.id}`,
    kind: 'kapsul',
    day,
    title: capsule.title.trim() || 'Kendine mektup',
    body: capsule.body.trim(),
    hasPhoto: false,
    relative: relativeDayLabel(day, now),
    capsule,
  };
}

/**
 * Fenerin bakabileceği anılar. Önce not, duygu veya fotoğraf taşıyan görevler,
 * günlükler ve açılmış kapsüller; hiçbiri yoksa düz görevler de sayılır.
 */
export function lanternPool(state: AppState, now = new Date()): LanternMemory[] {
  const cutoff = addDays(dayKey(now), -LANTERN_MIN_AGE);
  const rich: LanternMemory[] = [];
  const plain: LanternMemory[] = [];

  for (const completion of state.completions ?? []) {
    if (completion.day > cutoff) continue;
    const memory = completionMemory(completion, now);
    if (completion.note?.trim() || completion.mood || completion.hasPhoto) rich.push(memory);
    else plain.push(memory);
  }
  for (const entry of state.journal ?? []) {
    if (entry.day > cutoff || !entry.text.trim()) continue;
    rich.push(journalMemory(entry, now));
  }
  for (const capsule of state.capsules ?? []) {
    if (!capsule.openedAt) continue;
    const memory = capsuleMemory(capsule, now);
    if (memory.day > cutoff || !memory.body) continue;
    rich.push(memory);
  }

  const pool = rich.length ? rich : plain;
  return pool.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.id < b.id ? -1 : 1));
}

/** Her gün aynı anıyı seçer; gece yarısı yeni bir anı gelir. */
export function lanternMemory(state: AppState, now = new Date()): LanternMemory | null {
  const pool = lanternPool(state, now);
  if (!pool.length) return null;
  return pool[hashDay(dayKey(now)) % pool.length];
}

export function lanternMemoryCount(state: AppState, now = new Date()): number {
  return lanternPool(state, now).length;
}

export function lanternMeta(memory: LanternMemory): string {
  if (memory.kind === 'gunluk') return 'Günlük';
  if (memory.kind === 'kapsul') return 'Zaman kapsülü';
  const category = memory.category ? CATEGORIES[memory.category] : null;
  return category ? category.name : 'Küçük bir görev';
}

export function lanternDate(memory: LanternMemory): string {
  return formatDateTR(memory.day, { year: true });
}
