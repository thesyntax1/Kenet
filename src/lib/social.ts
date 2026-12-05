import type { CategoryId, Rarity } from '../types';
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
  if (!supabase) return { items: [], live: false };
  try {
    const { data, error } = await timeout(
      supabase.from('community_events').select('*').order('created_at', { ascending: false }).limit(limit),
    );
    if (error || !data?.length) return { items: [], live: false };
    return { items: (data as Record<string, unknown>[]).map(mapFeed), live: true };
  } catch {
    return { items: [], live: false };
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
  if (!supabase) return { total: 0, byCategory: {}, live: false };
  try {
    const { data, error } = await timeout(supabase.from('today_stats').select('*'));
    if (error || !data) throw new Error('no data');
    const byCategory: Record<string, number> = {};
    let total = 0;
    for (const row of data as { category: string; completions: number }[]) {
      byCategory[row.category] = row.completions;
      total += row.completions;
    }
    return { total, byCategory, live: true };
  } catch {
    return { total: 0, byCategory: {}, live: false };
  }
}

export async function fetchLeaderboard(weekStart: string, deviceId: string): Promise<{ rows: LeaderRow[]; live: boolean }> {
  const decorate = (rows: LeaderRow[]) =>
    rows
      .map((r) => ({ ...r, mine: r.deviceId === deviceId }))
      .sort((a, b) => b.sparks - a.sparks);
  if (!supabase) return { rows: [], live: false };
  try {
    const { data, error } = await timeout(
      supabase
        .from('weekly_scores')
        .select('device_id, display_name, sparks')
        .eq('week_start', weekStart)
        .order('sparks', { ascending: false })
        .limit(25),
    );
    if (error || !data?.length) return { rows: [], live: false };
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
    return { rows: [], live: false };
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
  if (!supabase) return { items: [], live: false };
  try {
    const { data, error } = await timeout(
      supabase.from('task_suggestions').select('*').order('votes', { ascending: false }).limit(20),
    );
    if (error || !data?.length) return { items: [], live: false };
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
    return { items: [], live: false };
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
