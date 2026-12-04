import { TASKS } from '../data/tasks';
import { SEASON_BY_ID, seasonOfTaskFlags } from '../data/seasons';
import type { BoxType, CategoryId, Completion, Profile, Task } from '../types';
import { hoursBucket } from '../lib/date';
import { seededRandom, weightedPick } from './rng';

export interface RecommendationInput {
  energy?: 'nazik' | 'denge' | 'cesur';
  now: Date;
  profile: Profile;
  history: Completion[];
  lastSeen: Record<string, string>;
  recentFailures?: CategoryId[];
  exclude?: string[];
  boxType: BoxType;
  streak: number;
  seedKey?: string;
  /** Aktif sezon kimliği; yalnızca o sezonun görevleri havuza girer. */
  season?: string;
  /** Mikro mod: yalnızca bir dakikalık görevler. */
  micro?: boolean;
  /** Cihazdaki ev/dışarıda sonucu; koordinat içermez. null = bilinmiyor. */
  outside?: boolean | null;
}

export interface Recommendation {
  task: Task;
  reasons: string[];
  score: number;
}

export const ALL_CATEGORIES: CategoryId[] = ['sosyal', 'beden', 'zihin', 'yaraticilik', 'iliski', 'gizem'];

const DIFFICULTY_TARGET: Record<1 | 2 | 3, number> = { 1: 1.7, 2: 2.7, 3: 3.7 };
const DURATION_ALLOWED: Record<2 | 5 | 15, Task['duration'][]> = {
  2: ['kisa'],
  5: ['kisa', 'orta'],
  15: ['kisa', 'orta', 'uzun'],
};
const HOUR_COMPAT: Record<string, string[]> = {
  sabah: ['sabah', 'her'],
  gunduz: ['sabah', 'gunduz', 'her'],
  aksam: ['gunduz', 'aksam', 'her'],
  gece: ['aksam', 'gece', 'her'],
};

export function isTaskEligible(task: Task, input: RecommendationInput): boolean {
  const { profile, now } = input;
  if (input.exclude?.includes(task.id)) return false;
  if (profile.categories.length && !profile.categories.includes(task.category)) return false;
  if (!profile.socialEnabled && task.social >= 2) return false;
  if (!DURATION_ALLOWED[profile.dailyMinutes].includes(task.duration)) return false;
  // 0.15.0 · Gizli kutu görevleri yalnızca gizli kutuda, sezonluk görevler yalnızca kendi sezonunda.
  if (task.flags.includes('gizli') && input.boxType !== 'gizli') return false;
  const seasonFlag = seasonOfTaskFlags(task.flags);
  if (seasonFlag && seasonFlag !== input.season) return false;
  // Mikro mod açıksa yalnızca mikro havuzu; kapalıysa mikro görevler normal kutuya karışmaz.
  if (Boolean(input.micro) !== task.flags.includes('mikro')) return false;
  if (profile.ageBucket === '13-17' && task.money) return false;
  if (profile.ageBucket === '13-17' && task.social >= 3) return false;
  const allowedHours = HOUR_COMPAT[hoursBucket(now)] ?? ['her'];
  if (!allowedHours.includes(task.hours) && task.hours !== 'her') return false;
  const seen = input.lastSeen[task.id];
  if (seen) {
    const gap = (startOfDay(now) - parseDayTime(seen)) / 86400000;
    if (gap >= 0 && gap < task.cooldown) return false;
  }
  if (task.flags.some((f) => ['riskli', 'alkol', 'su', 'yukseklik', 'arac'].includes(f))) return false;
  return true;
}

function parseDayTime(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getTime();
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function daysAgo(iso: string, now: Date): number {
  return Math.max(0, (startOfDay(now) - startOfDay(new Date(iso))) / 86400000);
}

function categoryCounts(history: Completion[], sinceDays: number, now: Date): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of history) {
    if (daysAgo(c.at, now) <= sinceDays) counts[c.category] = (counts[c.category] ?? 0) + 1;
  }
  return counts;
}

export function scoreTask(task: Task, input: RecommendationInput): { score: number; reasons: string[] } {
  const { profile, now, history } = input;
  const reasons: string[] = [];
  let score = 0;

  // 1) İlgi alanı — profil seçimi + geçmiş davranış
  const profileMatch = profile.categories.includes(task.category);
  const catHistory = history.filter((c) => c.category === task.category).length;
  const interest = (profileMatch ? 1 : 0.25) + Math.min(0.5, catHistory * 0.04);
  score += interest * 3.2;
  if (profileMatch) reasons.push(`${categoryName(task.category)} ilgi alanlarında`);
  else reasons.push('Konfor alanının biraz dışında bir deneme');

  // 2) Zorluk uyumu — günlük enerji, profil tercihinin önüne geçer.
  const baseTarget = DIFFICULTY_TARGET[profile.difficulty];
  const target =
    input.energy === 'nazik' ? Math.max(1.2, baseTarget - 0.9) : input.energy === 'cesur' ? Math.min(3.7, baseTarget + 0.9) : baseTarget;
  const fit = 1 - Math.min(1, Math.abs(task.difficulty - target) / 3);
  score += fit * 2.2;
  if (fit > 0.7) {
    reasons.push(
      input.energy === 'nazik' ? 'Bugün nazik bir gün, yumuşak bir adım' : input.energy === 'cesur' ? 'Bugün cesur moddasın' : 'Zorluk seviyene uygun',
    );
  }

  // 3) Tazelik
  const seenAt = input.lastSeen[task.id];
  const gap = seenAt ? (startOfDay(now) - parseDayTime(seenAt)) / 86400000 : 30;
  const freshness = Math.min(1, gap / 30);
  score += freshness * 2.4;
  if (gap >= 21) reasons.push(seenAt ? 'Uzun süredir karşına çıkmadı' : 'Senin için ilk kez seçildi');

  // 4) Benzer görevleri tamamlama geçmişi
  const subCompletions = history.filter((c) => c.sub === task.sub).length;
  score += Math.min(1, subCompletions * 0.15) * 1.2;
  if (subCompletions >= 3) reasons.push('Benzer görevleri daha önce tamamladın');

  // 5) Çeşitlilik bonusu
  const weekCounts = categoryCounts(history, 7, now);
  const weekTotal = Object.values(weekCounts).reduce((a, b) => a + b, 0);
  const share = weekTotal ? (weekCounts[task.category] ?? 0) / weekTotal : 0;
  score += (1 - share) * 1.6;
  if (weekTotal >= 3 && share < 0.2) reasons.push('Bu hafta biraz çeşitlilik iyi gelir');

  // 6) Seri durumu
  score += Math.min(1, input.streak / 14) * 0.9;
  if (input.streak >= 7 && task.difficulty >= 3) reasons.push('Serin güçlü, biraz cesur bir görev');

  // 7) Kutu türü uyumu
  const durationBias = input.boxType === 'efsane' ? 'uzun' : input.boxType === 'nadir' ? 'orta' : 'kisa';
  if (task.duration === durationBias) score += 1.4;
  if (input.boxType === 'gizli' && (task.category === 'gizem' || task.difficulty >= 3)) score += 0.8;
  if (input.boxType === 'donus' && task.difficulty <= 2) {
    score += 2.2;
    reasons.push('Uzun aradan sonra yumuşak bir başlangıç');
  }
  if (input.micro) reasons.unshift('Mikro mod: bir dakikalık küçük bir adım');
  const seasonFlag = seasonOfTaskFlags(task.flags);
  if (seasonFlag) {
    const season = SEASON_BY_ID[seasonFlag as keyof typeof SEASON_BY_ID];
    if (season) {
      score += 1.2;
      reasons.unshift(`${season.name} kutusundan bir davet`);
    }
  }
  if (task.flags.includes('gizli')) {
    score += 1;
    reasons.unshift('Gizli kutudan çıkan sürpriz bir görev');
  }

  // 8) Konum sinyali — yalnızca "evde/dışarıda" bilgisi, koordinat yok.
  if (input.outside === true) {
    if (task.place === 'ev') score -= 2.6;
    if (task.place === 'disari') {
      score += 2.1;
      reasons.unshift('Şu an dışarıdasın; bu davet oraya uygun');
    }
  } else if (input.outside === false) {
    if (task.place === 'disari') score -= 0.9;
    if (task.place === 'ev') score += 0.6;
  }

  // 9) Fotoğraf önerisi — koleksiyon değeri
  if (task.photo) score += 0.4;

  // Cezalar
  const failures = input.recentFailures ?? [];
  if (failures.includes(task.category)) score -= 1.6;
  const recentFailStreak = failures.slice(-3).filter((c) => c === task.category).length;
  if (recentFailStreak >= 3) score -= 2.4;
  const sameSubRecently = history.slice(-5).some((c) => c.sub === task.sub);
  if (sameSubRecently) score -= 0.7;

  // 10) Duygu sinyali — görev sonrası işaretlenen hisler gerçek bir geri bildirim.
  const moodHistory = history.filter((c) => c.mood && daysAgo(c.at, now) <= 14);
  const hardHere = moodHistory.filter((c) => c.category === task.category && c.mood === 'zor').length;
  const goodHere = moodHistory.filter(
    (c) => c.category === task.category && (c.mood === 'iyi' || c.mood === 'gururlu'),
  ).length;
  if (hardHere > 0) score -= Math.min(1.2, hardHere * 0.5);
  if (goodHere > 0) score += Math.min(0.9, goodHere * 0.35);
  if (goodHere >= 2) reasons.unshift('Bu tür görevler sana daha önce iyi gelmiş');

  // Zaman uyumu ödülü
  const bucket = hoursBucket(now);
  if (task.hours === bucket) {
    score += 0.5;
    reasons.push(`Şu an (${bucket === 'sabah' ? 'sabah' : bucket === 'gunduz' ? 'gündüz' : bucket === 'aksam' ? 'akşam' : 'gece'}) için uygun`);
  } else if (task.hours === 'her') {
    score += 0.15;
  }

  return { score, reasons: reasons.slice(0, 3) };
}

export function eligibleTasks(input: RecommendationInput): Task[] {
  let pool = TASKS.filter((t) => isTaskEligible(t, input));
  if (pool.length < 8) {
    const relaxed: RecommendationInput = { ...input, exclude: [], profile: { ...input.profile, categories: [] } };
    pool = TASKS.filter((t) => isTaskEligible(t, relaxed));
  }
  return pool;
}

export function recommendTask(input: RecommendationInput): Recommendation {
  const seed =
    input.seedKey ??
    `${input.boxType}:${startOfDay(input.now)}:${input.profile.name}${input.season ? `:${input.season}` : ''}${input.micro ? ':mikro' : ''}`;
  const rand = seededRandom(seed);
  // %15 "konfor dışı" keşif: ara sıra ilgi listesi dışından da görev öner.
  const explore = seededRandom(`${seed}:explore`)() < 0.15;
  const effective: RecommendationInput = explore
    ? { ...input, profile: { ...input.profile, categories: [] } }
    : input;
  let pool = eligibleTasks(effective);
  const relaxed = { ...effective, exclude: [], profile: { ...effective.profile, categories: [] as CategoryId[] } };
  // Gizli kutu her zaman sürpriz havuzundan, sezon kutusu her zaman sezon görevinden seçilir.
  // İlgi listesi daralsa bile bu iki kutu kendi özel görevini garanti eder.
  if (input.boxType === 'gizli') {
    const secretPool =
      pool.filter((task) => task.flags.includes('gizli')).length > 0
        ? pool.filter((task) => task.flags.includes('gizli'))
        : TASKS.filter((task) => task.flags.includes('gizli') && isTaskEligible(task, relaxed));
    if (secretPool.length) pool = secretPool;
  }
  if (input.season) {
    const seasonalPool =
      pool.filter((task) => seasonOfTaskFlags(task.flags) === input.season).length > 0
        ? pool.filter((task) => seasonOfTaskFlags(task.flags) === input.season)
        : TASKS.filter((task) => seasonOfTaskFlags(task.flags) === input.season && isTaskEligible(task, relaxed));
    if (seasonalPool.length) pool = seasonalPool;
  }
  const scored = pool.map((task) => ({ task, ...scoreTask(task, effective) }));
  scored.sort((a, b) => b.score - a.score);
  const shortlist = scored.slice(0, Math.min(12, scored.length));
  const chosen = weightedPick(shortlist, (s) => Math.max(0.05, s.score - shortlist[shortlist.length - 1].score + 0.4), rand) ?? shortlist[0];
  if (!chosen) {
    const safe = TASKS.filter(
      (task) =>
        !task.flags.includes('gizli') &&
        !task.flags.includes('mikro') &&
        !seasonOfTaskFlags(task.flags),
    );
    const fallback = safe[Math.floor(rand() * safe.length)] ?? TASKS[0];
    return { task: fallback, reasons: ['Bugün sana uygun bir sürpriz seçtim'], score: 0 };
  }
  return chosen;
}

export function chooseBoxType(params: { streak: number; daysSinceLast: number; premium: boolean; rand?: () => number }): BoxType {
  const rand = params.rand ?? Math.random;
  // Geri dönüş her şeyden önce gelir: uzun aradan sonra yumuşak kutu.
  if (params.daysSinceLast >= 7) return 'donus';
  // 0.15.0 · Gizli kutu artık seri şartına bağlı değil; her gün bağımsız ~%5 sürpriz.
  // Not: premium yalnızca ikinci kutuyu açar, gizli kutu şansını satın almaz.
  const secretRoll = rand();
  if (secretRoll < 0.05) return 'gizli';
  const roll = rand();
  if (params.streak >= 7 && roll < 0.65) return 'efsane';
  if (params.streak >= 3 && roll < 0.5) return 'nadir';
  return 'gunluk';
}

export function categoryName(id: CategoryId): string {
  const names: Record<CategoryId, string> = {
    sosyal: 'Sosyal Cesaret',
    beden: 'Beden',
    zihin: 'Zihin',
    yaraticilik: 'Yaratıcılık',
    iliski: 'İlişki',
    gizem: 'Gizemli & Komik',
  };
  return names[id];
}

/** Konfor dışı öneri: %15 olasılıkla ilgi listesi dışından bir kategori. */
export function explorationCategory(profile: Profile, rand: () => number = Math.random): CategoryId | null {
  if (rand() > 0.15) return null;
  const others = ALL_CATEGORIES.filter((c) => !profile.categories.includes(c));
  if (!others.length) return null;
  return others[Math.floor(rand() * others.length)];
}
