import type { AppState } from '../types';
import { AVATARS } from '../data/boxes';
import { BADGE_BY_ID } from '../data/badges';
import { levelInfo } from '../data/levels';
import {
  activeStatus,
  cleanBio,
  cleanDisplayName,
  normalizeUsername,
  usernameProblem,
  type ActiveStatus,
} from '../lib/account';
import { careerStats } from './career';

export interface ProfileCardData {
  displayName: string;
  handle: string | null;
  avatar: string;
  level: number;
  tier: string;
  title: string;
  bio: string;
  backdrop: string;
  badge: { icon: string; name: string } | null;
  status: ActiveStatus | null;
  anonymous: boolean;
  stats: {
    total: number;
    longestStreak: number;
    badges: number;
    badgesTotal: number;
    bestWeek: number;
    activeDays: number;
  };
}

/**
 * Paylaşım kartı için yalnızca profilde zaten görünen alanları seçer.
 * Görev metni, not, fotoğraf, ses, cihaz kimliği ve hesap anahtarı asla girmez.
 */
export function profileCardData(state: AppState, now = Date.now()): ProfileCardData {
  const career = careerStats(state);
  const level = levelInfo(state.economy?.xp ?? 0);
  const rawHandle = normalizeUsername(state.social?.username ?? '');
  const visibleHandle = !state.social?.hidden && rawHandle && !usernameProblem(rawHandle) ? rawHandle : null;
  const avatar = AVATARS.find((item) => item.id === state.inventory?.equipped.avatar)?.emoji ?? '🎁';
  const showcase = state.social?.showcaseBadge ? BADGE_BY_ID[state.social.showcaseBadge] : null;

  return {
    displayName: state.social?.hidden
      ? 'Anonim Kutu'
      : cleanDisplayName(state.social?.displayName ?? '') || 'Meraklı Kutu',
    handle: visibleHandle,
    avatar,
    level: level.level,
    tier: level.tier,
    title: level.title,
    bio: cleanBio(state.social?.bio ?? ''),
    backdrop: state.social?.backdrop || 'safak',
    badge: showcase ? { icon: showcase.icon, name: showcase.name } : null,
    status: activeStatus(state.social ?? {}, now),
    anonymous: Boolean(state.social?.hidden),
    stats: {
      total: career.total,
      longestStreak: career.longestStreak,
      badges: career.badges,
      badgesTotal: career.badgesTotal,
      bestWeek: career.bestWeek,
      activeDays: career.activeDays,
    },
  };
}

/** Kullanıcı adı gizliyse metin paylaşımı da bağlantı içermez. */
export function profileCardShareText(data: ProfileCardData): string {
  if (!data.handle) {
    return data.anonymous
      ? 'Kutucuk’ta küçük bir kutu. Ben de oradayım.'
      : 'Kutucuk’ta her gün küçük bir kutu.';
  }
  return `${data.displayName} (@${data.handle}) · Kutucuk’ta küçük bir kutu.`;
}
