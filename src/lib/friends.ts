import { CHAT_ENABLED } from './chat';
import { supabase } from './supabase';
import type { CareerStats } from '../engine/career';
import { normalizeUsername, usernameProblem } from './account';

export const SOCIAL_ENABLED = CHAT_ENABLED;

export interface FriendRow {
  friendship_id: string;
  status: 'bekliyor' | 'kabul';
  direction: 'gelen' | 'giden';
  device_id: string;
  display_name: string;
  avatar: string;
  level: number;
  streak: number;
  total: number;
  weekly: number;
  created_at: string;
  username?: string | null;
  bio?: string | null;
  backdrop?: string | null;
  badge_id?: string | null;
  career?: unknown;
  joined_at?: string | null;
  status_text?: string | null;
  status_emoji?: string | null;
  status_until?: string | null;
}

export interface DuelRow {
  id: string;
  task_id: string;
  note: string | null;
  status: 'bekliyor' | 'kabul' | 'red';
  direction: 'gelen' | 'giden';
  device_id: string;
  display_name: string;
  avatar: string;
  created_at: string;
  seen: boolean;
}

export interface FriendBoxRow {
  id: string;
  task_id: string;
  note: string | null;
  status: 'bekliyor' | 'alindi';
  seen: boolean;
  direction: 'gelen' | 'giden';
  device_id: string;
  display_name: string;
  avatar: string;
  created_at: string;
}

export interface NudgeRow {
  id: string;
  from_device: string;
  display_name: string;
  avatar: string;
  created_at: string;
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc(name, args);
    if (error) return null;
    return (Array.isArray(data) ? data[0] : data) as T;
  } catch {
    return null;
  }
}

export interface PlayerSnapshot {
  deviceId: string;
  displayName: string;
  avatar: string;
  level: number;
  streak: number;
  total: number;
  weekly: number;
  xp: number;
  token: string;
  bio: string;
  backdrop: string;
  badge: string | null;
  career: CareerStats;
  statusText: string;
  statusEmoji: string;
  statusUntil: string | null;
}

/** Herkese açık profil; cihaz kimliği ve hesap anahtarı asla dönmez. */
export interface PublicProfileRow {
  username: string;
  display_name: string;
  avatar: string;
  level: number;
  streak: number;
  total: number;
  weekly: number;
  xp: number;
  bio: string;
  backdrop: string;
  badge_id?: string | null;
  career?: unknown;
  joined_at?: string | null;
  status_text?: string | null;
  status_emoji?: string | null;
  status_until?: string | null;
}

/** Anonim oyuncu vitrini: arkadaş listesinde görünen ad, seviye ve seri. */
export async function syncPlayer(snapshot: PlayerSnapshot): Promise<boolean> {
  if (!SOCIAL_ENABLED) return false;
  const result = await rpc<{ ok?: boolean }>('upsert_player', {
    p_device: snapshot.deviceId,
    p_name: snapshot.displayName,
    p_avatar: snapshot.avatar,
    p_level: snapshot.level,
    p_streak: snapshot.streak,
    p_total: snapshot.total,
    p_weekly: snapshot.weekly,
    p_xp: snapshot.xp,
    p_token: snapshot.token,
    p_bio: snapshot.bio,
    p_backdrop: snapshot.backdrop,
    p_badge: snapshot.badge ?? '',
    p_career: snapshot.career,
    p_status_text: snapshot.statusText,
    p_status_emoji: snapshot.statusEmoji,
    p_status_until: snapshot.statusUntil,
  });
  return Boolean(result?.ok);
}

/** Giriş yapan hesabı bu cihazdaki oyuncu vitrinine bağlar. */
export async function linkPlayerToAccount(
  deviceId: string,
  token: string,
): Promise<{ ok: boolean; message: string }> {
  if (!SOCIAL_ENABLED) return { ok: false, message: 'Sosyal hesap kapalı.' };
  const result = await rpc<{ ok?: boolean; message?: string }>('link_player_to_account', {
    p_device: deviceId,
    p_token: token,
  });
  if (!result) return { ok: false, message: 'Hesap bağlanamadı.' };
  return { ok: Boolean(result.ok), message: result.message ?? 'Hesap bağlandı.' };
}

export async function claimUsername(
  deviceId: string,
  token: string,
  username: string,
): Promise<{ ok: boolean; message: string; username?: string }> {
  if (!SOCIAL_ENABLED) return { ok: false, message: 'Kullanıcı adı için bulut bağlantısı gerek.' };
  const result = await rpc<{ ok?: boolean; message?: string; code?: string; username?: string }>('claim_username', {
    p_device: deviceId,
    p_token: token,
    p_username: username,
  });
  if (!result) return { ok: false, message: 'Bağlantı kurulamadı. İnternete bağlanınca tekrar dene.' };
  return { ok: Boolean(result.ok), message: result.message ?? 'Kullanıcı adı alınamadı.', username: result.username };
}

export async function deleteRemoteAccount(
  deviceId: string,
  token: string,
): Promise<{ ok: boolean; message: string }> {
  if (!SOCIAL_ENABLED) return { ok: true, message: 'Sosyal hesap kapalı.' };
  const result = await rpc<{ ok?: boolean; message?: string }>('delete_my_account', {
    p_device: deviceId,
    p_token: token,
  });
  if (!result) return { ok: false, message: 'Hesap silinemedi. İnternete bağlanınca tekrar dene.' };
  return { ok: Boolean(result.ok), message: result.message ?? 'Hesap silinemedi.' };
}

export async function fetchPublicProfile(
  username: string,
): Promise<{ ok: boolean; message: string; profile?: PublicProfileRow }> {
  if (!SOCIAL_ENABLED) return { ok: false, message: 'Profil bağlantısı için bulut bağlantısı gerek.' };
  const normalized = normalizeUsername(username);
  if (usernameProblem(normalized)) return { ok: false, message: 'Bu kullanıcı adı geçerli değil.' };
  const result = await rpc<{ ok?: boolean; message?: string; profile?: PublicProfileRow }>('profile_by_username', {
    p_username: normalized,
  });
  if (!result) return { ok: false, message: 'Profil şu an açılamıyor. İnternete bağlanınca tekrar dene.' };
  return { ok: Boolean(result.ok), message: result.message ?? 'Profil bulunamadı.', profile: result.profile };
}

export async function fetchFriendCode(deviceId: string): Promise<string | null> {
  const result = await rpc<{ ok?: boolean; code?: string }>('my_friend_code', { p_device: deviceId });
  return result?.ok && result.code ? result.code : null;
}

export async function addFriendByCode(
  deviceId: string,
  code: string,
): Promise<{ ok: boolean; message: string; state?: 'sent' | 'accepted' }> {
  if (!SOCIAL_ENABLED) return { ok: false, message: 'Bağlantı yok. İnternete bağlanınca tekrar dene.' };
  if (!/^[A-Z0-9]{4,8}$/.test(code.trim().toUpperCase())) {
    return { ok: false, message: 'Kod 6 karakter olmalı (ör. 8MVCQ6).' };
  }
  const result = await rpc<{ ok?: boolean; message?: string; state?: 'sent' | 'accepted' }>('send_friend_request', {
    p_device: deviceId,
    p_code: code.trim().toUpperCase(),
  });
  if (!result) return { ok: false, message: 'İstek gönderilemedi.' };
  return { ok: Boolean(result.ok), message: result.message ?? 'İstek gönderildi.', state: result.state };
}

export async function fetchFriends(deviceId: string): Promise<FriendRow[]> {
  const result = await rpc<{ ok?: boolean; items?: FriendRow[] }>('list_friends', { p_device: deviceId });
  return Array.isArray(result?.items) ? result.items : [];
}

export async function respondFriendRequest(
  deviceId: string,
  id: string,
  accept: boolean,
): Promise<{ ok: boolean; message: string }> {
  const result = await rpc<{ ok?: boolean; message?: string }>('respond_friend_request', {
    p_device: deviceId,
    p_id: id,
    p_accept: accept,
  });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'İşlem tamamlanamadı.' };
}

export async function removeFriend(deviceId: string, other: string): Promise<{ ok: boolean; message: string }> {
  const result = await rpc<{ ok?: boolean; message?: string }>('remove_friend', { p_device: deviceId, p_other: other });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Arkadaşlıktan çıkarıldı.' };
}

export async function nudgeFriend(deviceId: string, other: string): Promise<{ ok: boolean; message: string }> {
  const result = await rpc<{ ok?: boolean; message?: string }>('nudge_friend', { p_device: deviceId, p_other: other });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Dürtülemedi.' };
}

export async function fetchNudges(deviceId: string): Promise<NudgeRow[]> {
  const result = await rpc<{ ok?: boolean; items?: NudgeRow[] }>('list_nudges', { p_device: deviceId });
  return Array.isArray(result?.items) ? result.items : [];
}

export async function markNudgesSeen(deviceId: string): Promise<void> {
  await rpc<{ ok?: boolean }>('mark_nudges_seen', { p_device: deviceId });
}

/** Arkadaşına belirli bir görevle meydan oku: kabul ederse bugünün kutusuna düşer. */
export async function sendDuel(
  deviceId: string,
  other: string,
  taskId: string,
  note?: string,
): Promise<{ ok: boolean; message: string }> {
  if (!SOCIAL_ENABLED) return { ok: false, message: 'Meydan okuma için internet gerekir.' };
  const result = await rpc<{ ok?: boolean; message?: string }>('send_duel', {
    p_device: deviceId,
    p_other: other,
    p_task: taskId,
    p_note: note ?? null,
  });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Meydan okuma gönderilemedi.' };
}

export async function fetchDuels(deviceId: string): Promise<DuelRow[]> {
  const result = await rpc<{ ok?: boolean; items?: DuelRow[] }>('list_duels', { p_device: deviceId });
  return Array.isArray(result?.items) ? result.items : [];
}

export async function respondDuel(
  deviceId: string,
  id: string,
  accept: boolean,
): Promise<{ ok: boolean; message: string }> {
  const result = await rpc<{ ok?: boolean; message?: string }>('respond_duel', {
    p_device: deviceId,
    p_id: id,
    p_accept: accept,
  });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Meydan okuma yanıtlanamadı.' };
}

export async function markDuelsSeen(deviceId: string): Promise<void> {
  await rpc<{ ok?: boolean }>('mark_duels_seen', { p_device: deviceId });
}

/** Arkadaşına kutu gönder: haftada 5, aynı arkadaşa günde 1. */
export async function sendFriendBox(
  deviceId: string,
  other: string,
  taskId: string,
  note?: string,
): Promise<{ ok: boolean; message: string }> {
  if (!SOCIAL_ENABLED) return { ok: false, message: 'Kutu göndermek için internet gerekir.' };
  const result = await rpc<{ ok?: boolean; message?: string }>('send_friend_box', {
    p_device: deviceId,
    p_other: other,
    p_task: taskId,
    p_note: note ?? null,
  });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Kutu gönderilemedi.' };
}

export async function fetchFriendBoxes(deviceId: string): Promise<FriendBoxRow[]> {
  const result = await rpc<{ ok?: boolean; items?: FriendBoxRow[] }>('list_friend_boxes', { p_device: deviceId });
  return Array.isArray(result?.items) ? result.items : [];
}

export async function claimFriendBox(
  deviceId: string,
  id: string,
): Promise<{ ok: boolean; message: string; taskId?: string; note?: string | null; from?: string }> {
  const result = await rpc<{ ok?: boolean; message?: string; task_id?: string; note?: string | null; from_name?: string }>(
    'claim_friend_box',
    { p_device: deviceId, p_id: id },
  );
  return {
    ok: Boolean(result?.ok),
    message: result?.message ?? 'Kutu açılamadı.',
    taskId: result?.task_id,
    note: result?.note ?? null,
    from: result?.from_name,
  };
}

export async function markFriendBoxesSeen(deviceId: string): Promise<void> {
  await rpc<{ ok?: boolean }>('mark_friend_boxes_seen', { p_device: deviceId });
}
