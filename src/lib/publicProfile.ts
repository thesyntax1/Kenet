import type { AppState } from '../types';
import type { PublicProfileRow } from './friends';
import { careerStats } from '../engine/career';
import { AVATARS } from '../data/boxes';
import { levelInfo } from '../data/levels';
import { dayKey, weekStartKey } from './date';

/** Kendi cihazındaki verilerden, sunucu yokken de açılabilen public profil görünümü. */
export function localPublicProfile(state: AppState): PublicProfileRow | null {
  if (!state.social.username) return null;
  const week = weekStartKey(dayKey());
  return {
    username: state.social.username,
    display_name: state.social.hidden ? 'Anonim Kutu' : state.social.displayName,
    avatar: AVATARS.find((item) => item.id === state.inventory.equipped.avatar)?.emoji ?? '🎁',
    level: levelInfo(state.economy.xp).level,
    streak: state.streak.current,
    total: state.completions.length,
    weekly: state.completions.filter((completion) => weekStartKey(completion.day) === week).length,
    xp: state.economy.xp,
    bio: state.social.bio,
    backdrop: state.social.backdrop,
    badge_id: state.social.showcaseBadge,
    career: careerStats(state),
    joined_at: state.profile.joinedAt,
    status_text: state.social.statusText,
    status_emoji: state.social.statusEmoji,
    status_until: state.social.statusUntil,
  };
}
