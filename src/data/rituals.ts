import type { CategoryId, DurationBucket, Task } from '../types';
import { TASKS } from './tasks';

export interface RitualDef {
  id: string;
  name: string;
  desc: string;
  emoji: string;
  accent: string;
  /** Ritüelin adımlarını besleyen kategoriler. */
  categories: CategoryId[];
  /** Yalnızca kısa/orta görevler: ritüel bir maraton değil. */
  durations: DurationBucket[];
  /** Tahmini toplam süre (dakika). */
  minutes: number;
  /** Tamamlanınca verilen kıvılcım. */
  reward: number;
  timeHint: string;
}

/**
 * Hazır ritüeller: üç adımlık küçük bir sıra. Kullanıcı isterse adım listesini
 * görür, isterse doğrudan başlatır. Görevler her gün deterministik olarak
 * döner; aynı gün aynı ritüel aynı üç adımı verir.
 */
export const RITUALS: RitualDef[] = [
  {
    id: 'sabah',
    name: 'Sabah Yumuşaklığı',
    desc: 'Güne acele etmeden başlamak için üç küçük adım.',
    emoji: '🌅',
    accent: '#F5B942',
    categories: ['beden', 'zihin', 'sosyal'],
    durations: ['kisa'],
    minutes: 4,
    reward: 18,
    timeHint: 'sabah',
  },
  {
    id: 'aksam',
    name: 'Akşam Kapanışı',
    desc: 'Günü kapatmadan önce zihni boşaltan kısa bir sıra.',
    emoji: '🌙',
    accent: '#A78BFA',
    categories: ['zihin', 'iliski', 'gizem'],
    durations: ['kisa'],
    minutes: 5,
    reward: 18,
    timeHint: 'akşam',
  },
  {
    id: 'bag',
    name: 'Bağ Kurma',
    desc: 'Birine dokunmak, bir bağ tazelemek için üç adım.',
    emoji: '🫂',
    accent: '#F08A9B',
    categories: ['sosyal', 'iliski'],
    durations: ['kisa', 'orta'],
    minutes: 6,
    reward: 20,
    timeHint: 'gün içinde',
  },
  {
    id: 'yaratici',
    name: 'Yaratıcı Kıvılcım',
    desc: 'Elini, gözünü ve merakını aynı masaya oturt.',
    emoji: '🎨',
    accent: '#7FE7F5',
    categories: ['yaraticilik', 'gizem'],
    durations: ['kisa', 'orta'],
    minutes: 8,
    reward: 20,
    timeHint: 'canın istediğinde',
  },
  {
    id: 'cesaret',
    name: 'Küçük Cesaret',
    desc: 'Bugünü biraz genişletmek isteyenler için üç adım.',
    emoji: '🔥',
    accent: '#E9824B',
    categories: ['beden', 'sosyal', 'zihin'],
    durations: ['orta'],
    minutes: 9,
    reward: 22,
    timeHint: 'enerjin varken',
  },
];

export const RITUAL_BY_ID: Record<string, RitualDef> = Object.fromEntries(RITUALS.map((ritual) => [ritual.id, ritual]));

function seedFor(day: string, ritualId: string): number {
  let seed = 17;
  for (const char of `${day}:${ritualId}`) seed = (seed * 31 + char.charCodeAt(0)) % 100003;
  return seed;
}

/**
 * Ritüelin üç adımını seçer. Son üç gündeki görevler mümkünse atlanır; havuz
 * daralırsa tekrar kullanılabilir. Seçim güne ve ritüele göre sabittir.
 */
export function ritualSteps(ritual: RitualDef, day: string, recentTaskIds: string[] = []): Task[] {
  const recent = new Set(recentTaskIds);
  const pool = TASKS.filter(
    (task) => ritual.categories.includes(task.category) && ritual.durations.includes(task.duration) && task.social <= 2,
  );
  if (pool.length === 0) return [];
  const fresh = pool.filter((task) => !recent.has(task.id));
  const source = fresh.length >= 3 ? fresh : pool;
  const seed = seedFor(day, ritual.id);
  const picked: Task[] = [];
  for (let attempt = 0; attempt < source.length * 4 && picked.length < 3; attempt += 1) {
    const index = (seed * (attempt + 1) + attempt * attempt * 13) % source.length;
    const task = source[index];
    if (task && !picked.some((item) => item.id === task.id)) picked.push(task);
  }
  return picked;
}

export function ritualTotalMinutes(tasks: Task[]): number {
  const weight: Record<DurationBucket, number> = { kisa: 1, orta: 4, uzun: 10 };
  return tasks.reduce((sum, task) => sum + weight[task.duration], 0);
}

/** Ana ekranda günün önerilen ritüeli: saate göre sabah/akşam, yoksa yaratıcı. */
export function suggestedRitual(hour: number): RitualDef {
  if (hour >= 5 && hour < 11) return RITUAL_BY_ID.sabah;
  if (hour >= 18 || hour < 3) return RITUAL_BY_ID.aksam;
  return RITUAL_BY_ID.yaratici;
}
