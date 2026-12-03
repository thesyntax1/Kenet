import type { CategoryId, Rarity } from '../types';
import { CATEGORY_ORDER } from '../data/tasks';
import { supabase } from './supabase';

export interface FeedItem {
  id: number;
  name: string;
  text: string;
  category: CategoryId;
  rarity: Rarity;
  source: 'gorev' | 'meydan' | 'oneri';
  at: string;
  reactions: { alkis: number; kalp: number; gulme: number };
  mine?: boolean;
}

export interface LeaderRow {
  deviceId: string;
  name: string;
  sparks: number;
  mine?: boolean;
}

export interface Suggestion {
  id: number;
  name: string;
  text: string;
  category: CategoryId;
  votes: number;
  status: string;
  at: string;
}

export interface CommunityStats {
  total: number;
  byCategory: Record<string, number>;
  live: boolean;
}

const DEMO_NAMES = ['Meraklı Deniz', 'Utangaç Efe', 'Gece Kuşu', 'Selin', 'Kaos Ustası', 'Sessiz Bilge', 'Kutup Yıldızı', 'Bahçe Bilgesi'];
const DEMO_TASKS: { text: string; category: CategoryId; rarity: Rarity; minutes: number; name: string }[] = [
  { text: 'Kasiyere iyi günler diledim, göz teması kurdum.', category: 'sosyal', rarity: 'yaygin', minutes: 6, name: 'Meraklı Deniz' },
  { text: 'Bir arkadaşıma 2 yıl önceki anımızı hatırlattım.', category: 'iliski', rarity: 'yaygin', minutes: 24, name: 'Utangaç Efe' },
  { text: '10 dakika yürüdüm, telefonumu evde bıraktım.', category: 'beden', rarity: 'yaygin', minutes: 48, name: 'Selin' },
  { text: 'Bugün hiçbir şey yapmadan 5 dakika oturdum.', category: 'zihin', rarity: 'nadir', minutes: 92, name: 'Gece Kuşu' },
  { text: 'Kötü bir resim çizdim ve güldüm.', category: 'yaraticilik', rarity: 'yaygin', minutes: 130, name: 'Meraklı Deniz' },
  { text: 'Farklı bir yoldan eve döndüm, yeni bir kafe keşfettim.', category: 'gizem', rarity: 'gizli', minutes: 180, name: 'Kaos Ustası' },
  { text: 'Bir tanıdığıma gerçekten dinlediğim bir soru sordum.', category: 'sosyal', rarity: 'nadir', minutes: 240, name: 'Sessiz Bilge' },
  { text: 'Torunuma mektup yazdım, postaya verdim.', category: 'iliski', rarity: 'nadir', minutes: 300, name: 'Bahçe Bilgesi' },
];

export const DEMO_FEED: FeedItem[] = DEMO_TASKS.map((t, i) => ({
  id: -(i + 1),
  name: t.name,
  text: t.text,
  category: t.category,
  rarity: t.rarity,
  source: 'gorev',
  at: new Date(Date.now() - t.minutes * 60000).toISOString(),
  reactions: { alkis: 12 + i * 3, kalp: 6 + i, gulme: i % 3 },
}));

const DEMO_LEADERBOARD: LeaderRow[] = [
  { deviceId: 'demo-1', name: 'Kutup Yıldızı', sparks: 420 },
  { deviceId: 'demo-2', name: 'Meraklı Deniz', sparks: 365 },
  { deviceId: 'demo-3', name: 'Sessiz Bilge', sparks: 310 },
  { deviceId: 'demo-4', name: 'Kaos Ustası', sparks: 275 },
  { deviceId: 'demo-5', name: 'Gece Kuşu', sparks: 240 },
  { deviceId: 'demo-6', name: 'Utangaç Efe', sparks: 190 },
  { deviceId: 'demo-7', name: 'Selin', sparks: 150 },
];

const DEMO_SUGGESTIONS: Suggestion[] = [
  { id: -1, name: 'Meraklı Deniz', text: 'Bir sokak müzisyenini 30 saniye dinle', category: 'yaraticilik', votes: 34, status: 'yayinda', at: new Date().toISOString() },
  { id: -2, name: 'Gece Kuşu', text: 'Gökyüzüne bak ve bir buluta isim ver', category: 'gizem', votes: 27, status: 'yayinda', at: new Date().toISOString() },
  { id: -3, name: 'Sessiz Bilge', text: 'Birine öğrendiğin tek bir şeyi anlat', category: 'iliski', votes: 19, status: 'yayinda', at: new Date().toISOString() },
];

async function timeout<T>(promise: PromiseLike<T>, ms = 7000): Promise<T> {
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

function mapFeed(row: Record<string, unknown>): FeedItem {
  const reactions = (row.reactions as Record<string, number>) ?? {};
  return {
    id: Number(row.id),
    name: String(row.display_name ?? 'Anonim'),
    text: String(row.task_text ?? ''),
    category: (row.category as CategoryId) ?? 'gizem',
    rarity: (row.rarity as Rarity) ?? 'yaygin',
    source: (row.source as FeedItem['source']) ?? 'gorev',
    at: String(row.created_at ?? new Date().toISOString()),
    reactions: { alkis: reactions.alkis ?? 0, kalp: reactions.kalp ?? 0, gulme: reactions.gulme ?? 0 },
  };
}

export async function fetchFeed(limit = 30): Promise<{ items: FeedItem[]; live: boolean }> {
  if (!supabase) return { items: DEMO_FEED, live: false };
  try {
    const { data, error } = await timeout(
      supabase.from('community_events').select('*').order('created_at', { ascending: false }).limit(limit),
    );
    if (error || !data?.length) return { items: DEMO_FEED, live: false };
    return { items: (data as Record<string, unknown>[]).map(mapFeed), live: true };
  } catch {
    return { items: DEMO_FEED, live: false };
  }
}

export async function postCommunityEvent(params: {
  deviceId: string;
  displayName: string;
  text: string;
  category: CategoryId;
  rarity: Rarity;
  sparks: number;
  source?: 'gorev' | 'meydan';
}): Promise<{ ok: boolean; item?: FeedItem; message?: string }> {
  if (!supabase) return { ok: false, message: 'Çevrimdışısın, not yerel olarak saklandı.' };
  try {
    const { data, error } = await timeout(
      supabase
        .from('community_events')
        .insert({
          device_id: params.deviceId,
          display_name: params.displayName.slice(0, 24),
          task_text: params.text.slice(0, 140),
          category: params.category,
          rarity: params.rarity,
          sparks: params.sparks,
          source: params.source ?? 'gorev',
        })
        .select()
        .single(),
    );
    if (error) return { ok: false, message: error.message };
    return { ok: true, item: mapFeed(data as Record<string, unknown>) };
  } catch {
    return { ok: false, message: 'Bağlantı kurulamadı, hareket yerelde kaldı.' };
  }
}

export async function reactToEvent(id: number, kind: 'alkis' | 'kalp' | 'gulme'): Promise<FeedItem['reactions'] | null> {
  if (!supabase || id < 0) return null;
  try {
    const { data, error } = await timeout(supabase.rpc('react_to_event', { p_event_id: id, p_kind: kind }));
    if (error || !data) return null;
    const r = data as Record<string, number>;
    return { alkis: r.alkis ?? 0, kalp: r.kalp ?? 0, gulme: r.gulme ?? 0 };
  } catch {
    return null;
  }
}

export async function fetchCommunityStats(): Promise<CommunityStats> {
  if (!supabase) {
    return {
      total: 1248,
      byCategory: CATEGORY_ORDER.reduce((acc, c, i) => ({ ...acc, [c]: 180 + i * 43 }), {}),
      live: false,
    };
  }
  try {
    const { data, error } = await timeout(supabase.from('today_stats').select('*'));
    if (error || !data) throw new Error('no data');
    const byCategory: Record<string, number> = {};
    let total = 0;
    for (const row of data as { category: string; completions: number }[]) {
      byCategory[row.category] = row.completions;
      total += row.completions;
    }
    if (total < 20) {
      return {
        total: 1248,
        byCategory: CATEGORY_ORDER.reduce((acc, c, i) => ({ ...acc, [c]: 180 + i * 43 }), {}),
        live: false,
      };
    }
    return { total, byCategory, live: true };
  } catch {
    return {
      total: 1248,
      byCategory: CATEGORY_ORDER.reduce((acc, c, i) => ({ ...acc, [c]: 180 + i * 43 }), {}),
      live: false,
    };
  }
}

export async function fetchLeaderboard(weekStart: string, deviceId: string): Promise<{ rows: LeaderRow[]; live: boolean }> {
  const decorate = (rows: LeaderRow[]) =>
    rows
      .map((r) => ({ ...r, mine: r.deviceId === deviceId }))
      .sort((a, b) => b.sparks - a.sparks);
  if (!supabase) return { rows: decorate(DEMO_LEADERBOARD), live: false };
  try {
    const { data, error } = await timeout(
      supabase
        .from('weekly_scores')
        .select('device_id, display_name, sparks')
        .eq('week_start', weekStart)
        .order('sparks', { ascending: false })
        .limit(25),
    );
    if (error || !data?.length) return { rows: decorate(DEMO_LEADERBOARD), live: false };
    return {
      rows: decorate(
        (data as { device_id: string; display_name: string; sparks: number }[]).map((r) => ({
          deviceId: r.device_id,
          name: r.display_name,
          sparks: r.sparks,
        })),
      ),
      live: true,
    };
  } catch {
    return { rows: decorate(DEMO_LEADERBOARD), live: false };
  }
}

export async function submitWeeklyScore(params: {
  deviceId: string;
  name: string;
  weekStart: string;
  sparks: number;
}): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { error } = await timeout(
      supabase.rpc('submit_weekly_score', {
        p_device_id: params.deviceId,
        p_display_name: params.name,
        p_week_start: params.weekStart,
        p_sparks: params.sparks,
      }),
    );
    return !error;
  } catch {
    return false;
  }
}

export async function fetchSuggestions(): Promise<{ items: Suggestion[]; live: boolean }> {
  if (!supabase) return { items: DEMO_SUGGESTIONS, live: false };
  try {
    const { data, error } = await timeout(
      supabase.from('task_suggestions').select('*').order('votes', { ascending: false }).limit(20),
    );
    if (error || !data?.length) return { items: DEMO_SUGGESTIONS, live: false };
    return {
      items: (data as Record<string, unknown>[]).map((r) => ({
        id: Number(r.id),
        name: String(r.author_name ?? 'Anonim'),
        text: String(r.text ?? ''),
        category: (r.category as CategoryId) ?? 'gizem',
        votes: Number(r.votes ?? 0),
        status: String(r.status ?? 'inceleniyor'),
        at: String(r.created_at ?? ''),
      })),
      live: true,
    };
  } catch {
    return { items: DEMO_SUGGESTIONS, live: false };
  }
}

export async function addSuggestion(params: {
  deviceId: string;
  name: string;
  text: string;
  category: CategoryId;
}): Promise<{ ok: boolean; message: string; item?: Suggestion }> {
  if (!supabase) return { ok: false, message: 'Çevrimdışı moddasın; öneri kaydedilemedi.' };
  try {
    const { data, error } = await timeout(
      supabase
        .from('task_suggestions')
        .insert({
          device_id: params.deviceId,
          author_name: params.name.slice(0, 24),
          text: params.text.slice(0, 120),
          category: params.category,
        })
        .select()
        .single(),
    );
    if (error) return { ok: false, message: error.message };
    const r = data as Record<string, unknown>;
    return {
      ok: true,
      message: 'Öneri editör incelemesine gönderildi. Teşekkürler!',
      item: {
        id: Number(r.id),
        name: String(r.author_name),
        text: String(r.text),
        category: r.category as CategoryId,
        votes: 0,
        status: 'inceleniyor',
        at: String(r.created_at),
      },
    };
  } catch {
    return { ok: false, message: 'Bağlantı kurulamadı.' };
  }
}

export async function voteSuggestion(id: number): Promise<number | null> {
  if (!supabase || id < 0) return null;
  try {
    const { data, error } = await timeout(supabase.rpc('vote_suggestion', { p_id: id }));
    if (error) return null;
    return Number(data);
  } catch {
    return null;
  }
}
