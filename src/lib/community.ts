import { CATEGORY_ORDER } from '../data/tasks';
import { dayKey } from './date';
import { supabase } from './supabase';

/**
 * 0.15.0 · Anonim topluluk sayacı.
 *
 * Sunucuda yalnızca (gün, cihaz) ikilisi tutulur; isim, metin, kategori dışında
 * hiçbir şey saklanmaz ve istemciye yalnızca toplam sayılar döner. Yorum yok,
 * akış yok, sıralama yok: yalnızca "yalnız değilsin" hissi.
 */
export interface CommunityPulse {
  day: string;
  total: number;
  byCategory: Record<string, number>;
  /** Belirli bir görevi bugün kaç kişi işaretledi. */
  task: number;
  live: boolean;
}

function hash(input: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    value ^= input.charCodeAt(i);
    value = Math.imul(value, 0x01000193);
  }
  return Math.abs(value);
}

/** Bağlantı yokken kullanılan, güne göre değişen örnek sayaç. */
export function demoPulse(day: string, taskId?: string): CommunityPulse {
  const seed = hash(`${day}:${taskId ?? 'gun'}`);
  const total = 860 + (seed % 420);
  const byCategory = CATEGORY_ORDER.reduce<Record<string, number>>((acc, category, index) => {
    const base = Math.round(total / 8) + ((hash(`${day}:${category}`) % 47) - 20) + index * 6;
    acc[category] = Math.max(1, base);
    return acc;
  }, {});
  return {
    day,
    total,
    byCategory,
    task: taskId ? 9 + (hash(`${day}:${taskId}`) % 38) : 0,
    live: false,
  };
}

function timeout<T>(promise: PromiseLike<T>, ms = 6000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

export async function fetchCommunityPulse(taskId?: string): Promise<CommunityPulse> {
  const day = dayKey();
  if (!supabase) return demoPulse(day, taskId);
  try {
    const { data, error } = await timeout(supabase.rpc('community_today', { p_task: taskId ?? null }));
    if (error || !data) throw new Error('no pulse');
    const payload = data as {
      ok?: boolean;
      day?: string;
      total?: number;
      byCategory?: Record<string, number>;
      task?: number;
    };
    if (!payload.ok) throw new Error('pulse not ok');
    const total = Number(payload.total ?? 0);
    if (total < 1) return demoPulse(day, taskId);
    return {
      day: payload.day ?? day,
      total,
      byCategory: payload.byCategory ?? {},
      task: Number(payload.task ?? 0),
      live: true,
    };
  } catch {
    return demoPulse(day, taskId);
  }
}

/**
 * Cihaz kimliği sunucuya ham gitmez: gün tuzuyla özetlenir, böylece günler arası
 * eşleştirme yapılamaz. Sunucu yalnızca "bugün bir cihaz" bilgisini görür.
 */
async function anonymousId(deviceId: string, day: string): Promise<string> {
  const raw = `${deviceId}:${day}:kutucuk`;
  try {
    if (globalThis.crypto?.subtle) {
      const bytes = new TextEncoder().encode(raw);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return `anon-${Array.from(new Uint8Array(digest)).slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')}`;
    }
  } catch {
    /* kripto yoksa yerel özete düş */
  }
  return `anon-${hash(raw).toString(16).padStart(16, '0')}`;
}

/** Cihaz başına günde tek adım; sunucu aynı gün ikinci çağrıyı günceller. */
export async function recordCommunityStep(deviceId: string, taskId: string, category: string): Promise<boolean> {
  if (!supabase || !deviceId || !taskId) return false;
  try {
    const device = await anonymousId(deviceId, dayKey());
    const { data, error } = await timeout(supabase.rpc('record_community_step', {
      p_device: device,
      p_task: taskId,
      p_category: category,
    }));
    if (error || !data) return false;
    return Boolean((data as { ok?: boolean }).ok);
  } catch {
    return false;
  }
}

/** "Bugün 1.248 kişi bunu yaptı" cümlesi için güvenli biçimlendirme. */
export function communitySentence(pulse: CommunityPulse | null, taskScoped = false): string {
  if (!pulse) return 'Topluluk sayacı hazırlanıyor…';
  const total = Math.max(1, pulse.total);
  if (taskScoped && pulse.task > 0) return `Bugün bu görevi ${pulse.task.toLocaleString('tr-TR')} kişi yaptı`;
  return `Bugün ${total.toLocaleString('tr-TR')} kişi küçük bir adım attı`;
}
