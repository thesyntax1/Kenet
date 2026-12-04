import { SOCIAL_ENABLED } from './friends';
import { supabase } from './supabase';

export interface ClanInfo {
  id: string;
  name: string;
  tag: string;
  description: string;
  invite_code: string;
  owner: string;
  created_at: string;
  is_owner: boolean;
  weekly_total: number;
  /** Üye sayısına göre ortak haftalık hedef (5–10 kişi). */
  weekly_target?: number;
  rank: number;
  member_count: number;
  announcement?: string | null;
}

export interface ClanMember {
  device_id: string;
  display_name: string;
  avatar: string;
  level: number;
  streak: number;
  weekly: number;
  total: number;
  role: 'kurucu' | 'uye';
  joined_at: string;
  me: boolean;
}

export interface ClanMessage {
  id: string;
  device_id: string;
  display_name: string;
  body: string;
  created_at: string;
}

export interface ClanQuestStatus {
  weekly: number;
  target: number;
  reward: number;
  claimed: boolean;
}

export interface ClanBoardRow {
  name: string;
  tag: string;
  description: string;
  members: number;
  weekly: number;
}

/** Sunucudaki hedefle aynı kural: kişi başı 5 görev, 20–50 arası. */
export function clanGoalTarget(memberCount: number, weeklyTarget?: number | null): number {
  if (typeof weeklyTarget === 'number' && Number.isFinite(weeklyTarget)) return weeklyTarget;
  return Math.max(20, Math.min(50, Math.round(memberCount) * 5));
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

export async function createClan(
  deviceId: string,
  name: string,
  tag: string,
  description: string,
): Promise<{ ok: boolean; message: string; inviteCode?: string }> {
  if (!SOCIAL_ENABLED) return { ok: false, message: 'Kulüp için internet bağlantısı gerekir.' };
  const result = await rpc<{ ok?: boolean; message?: string; invite_code?: string }>('create_clan', {
    p_device: deviceId,
    p_name: name,
    p_tag: tag,
    p_desc: description,
  });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Kulüp kurulamadı.', inviteCode: result?.invite_code };
}

export async function joinClan(deviceId: string, code: string): Promise<{ ok: boolean; message: string }> {
  if (!SOCIAL_ENABLED) return { ok: false, message: 'Kulüp için internet bağlantısı gerekir.' };
  const result = await rpc<{ ok?: boolean; message?: string }>('join_clan', {
    p_device: deviceId,
    p_code: code.trim().toUpperCase(),
  });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Kulübe katılınamadı.' };
}

export async function fetchMyClan(
  deviceId: string,
): Promise<{ clan: ClanInfo | null; members: ClanMember[]; ok: boolean }> {
  const result = await rpc<{ ok?: boolean; clan?: ClanInfo | null; members?: ClanMember[] }>('my_clan', {
    p_device: deviceId,
  });
  return { ok: result?.ok !== false, clan: result?.clan ?? null, members: Array.isArray(result?.members) ? result.members : [] };
}

export async function leaveClan(deviceId: string): Promise<{ ok: boolean; message: string }> {
  const result = await rpc<{ ok?: boolean; message?: string }>('leave_clan', { p_device: deviceId });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Kulüpten ayrılınamadı.' };
}

export async function fetchClanLeaderboard(limit = 10): Promise<ClanBoardRow[]> {
  const result = await rpc<{ ok?: boolean; items?: ClanBoardRow[] }>('clan_leaderboard', { p_limit: limit });
  return Array.isArray(result?.items) ? result.items : [];
}

export async function fetchClanMessages(deviceId: string): Promise<ClanMessage[]> {
  const result = await rpc<{ ok?: boolean; items?: ClanMessage[] }>('list_clan_messages', {
    p_device: deviceId,
    p_limit: 60,
  });
  return Array.isArray(result?.items) ? result.items : [];
}

export async function sendClanMessage(
  deviceId: string,
  body: string,
): Promise<{ ok: boolean; message: string; data?: ClanMessage }> {
  const result = await rpc<{ ok?: boolean; message?: string; message_row?: ClanMessage }>('send_clan_message', {
    p_device: deviceId,
    p_body: body,
  });
  return {
    ok: Boolean(result?.ok),
    message: result?.message ?? (result?.ok ? 'Gönderildi.' : 'Mesaj gönderilemedi.'),
    data: result?.message_row,
  };
}

export async function claimClanReward(
  deviceId: string,
): Promise<{ ok: boolean; reward: number; message: string }> {
  const result = await rpc<{ ok?: boolean; reward?: number; message?: string }>('claim_clan_reward', {
    p_device: deviceId,
  });
  return { ok: Boolean(result?.ok), reward: result?.reward ?? 0, message: result?.message ?? 'Ödül alınamadı.' };
}

export async function kickClanMember(
  ownerId: string,
  memberId: string,
): Promise<{ ok: boolean; message: string }> {
  const result = await rpc<{ ok?: boolean; message?: string }>('kick_clan_member', {
    p_owner: ownerId,
    p_member: memberId,
  });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Üye çıkarılamadı.' };
}

export async function deleteClanMessage(deviceId: string, id: string): Promise<{ ok: boolean; message: string }> {
  const result = await rpc<{ ok?: boolean; message?: string }>('delete_own_clan_message', {
    p_device: deviceId,
    p_id: id,
  });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Silinemedi.' };
}

/** Kulübün haftalık ortak görevi: 120 görev toplanınca her üye bir kez ödül alır. */
export async function fetchClanQuestStatus(
  deviceId: string,
): Promise<{ ok: boolean; quest: ClanQuestStatus | null; message?: string }> {
  const result = await rpc<{ ok?: boolean; weekly?: number; target?: number; reward?: number; claimed?: boolean; message?: string }>(
    'clan_quest_status',
    { p_device: deviceId },
  );
  if (!result || result.ok === false) {
    return { ok: false, quest: null, message: result?.message };
  }
  return {
    ok: true,
    quest: {
      weekly: result.weekly ?? 0,
      target: result.target ?? 25,
      reward: result.reward ?? 25,
      claimed: Boolean(result.claimed),
    },
  };
}

export async function claimClanQuest(
  deviceId: string,
): Promise<{ ok: boolean; reward: number; message: string }> {
  const result = await rpc<{ ok?: boolean; reward?: number; message?: string }>('claim_clan_quest', {
    p_device: deviceId,
  });
  return { ok: Boolean(result?.ok), reward: result?.reward ?? 0, message: result?.message ?? 'Ödül alınamadı.' };
}

/** Kurucu, kulübün sohbetinin üstünde görünen kısa duyuruyu günceller. */
export async function setClanAnnouncement(
  ownerId: string,
  text: string,
): Promise<{ ok: boolean; message: string }> {
  const result = await rpc<{ ok?: boolean; message?: string }>('set_clan_announcement', {
    p_owner: ownerId,
    p_text: text,
  });
  return { ok: Boolean(result?.ok), message: result?.message ?? 'Duyuru güncellenemedi.' };
}
