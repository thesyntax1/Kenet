import { beforeEach, describe, expect, it } from 'vitest';
import { profileCardData, profileCardShareText } from './engine/profileCard';
import { dayKey } from './lib/date';
import { useGame } from './store/useGame';
import type { Completion } from './types';

function completion(id: string, day: string, category: Completion['category'] = 'sosyal'): Completion {
  return {
    id,
    taskId: `gorev-${id}`,
    text: 'Gizli kalması gereken görev metni',
    category,
    sub: 'test',
    rarity: 'yaygin',
    at: `${day}T10:00:00.000Z`,
    day,
    note: 'Bu not asla karta girmemeli',
    hasPhoto: false,
    hasAudio: false,
    partial: false,
    sparks: 0,
    xp: 0,
    shared: false,
  };
}

describe('profil kartı', () => {
  beforeEach(() => {
    useGame.getState().resetAll();
  });

  it('yalnızca görünen profil alanlarını ve sayıları taşır', () => {
    const now = Date.parse('2026-05-12T12:00:00.000Z');
    useGame.setState((state) => ({
      social: {
        ...state.social,
        displayName: '  Deniz  ',
        username: 'Deniz_K',
        bio: 'Küçük adımlar.',
        backdrop: 'deniz',
        showcaseBadge: 'ilk-adim',
        statusText: 'bugün yavaşım',
        statusEmoji: '☕',
        statusUntil: new Date(now + 86400000).toISOString(),
      },
      completions: [completion('1', dayKey()), completion('2', dayKey(), 'beden')],
      focusLog: [{ id: 'f1', at: `${dayKey()}T09:00:00.000Z`, day: dayKey(), minutes: 25, taskText: 'odak' }],
      badges: { 'ilk-adim': '2026-05-01' },
      streak: { ...useGame.getState().streak, longest: 6 },
    }));
    const data = profileCardData(useGame.getState(), now);
    expect(data.displayName).toBe('Deniz');
    expect(data.handle).toBe('deniz_k');
    expect(data.status).toEqual({ text: 'bugün yavaşım', emoji: '☕', until: new Date(now + 86400000).toISOString() });
    expect(data.badge).toEqual({ icon: '🌱', name: 'İlk Adım' });
    expect(data.stats).toMatchObject({ total: 2, longestStreak: 6, badges: 1 });
    expect(profileCardShareText(data)).toContain('@deniz_k');
    expect(JSON.stringify(data)).not.toContain('Gizli kalması gereken');
    expect(JSON.stringify(data)).not.toContain('Bu not asla');
  });

  it('anonim görünümde adı, kullanıcı adını ve bağlantıyı gizler', () => {
    useGame.setState((state) => ({
      social: {
        ...state.social,
        hidden: true,
        displayName: 'Deniz',
        username: 'deniz_k',
        statusText: 'bugün buradayım',
        statusEmoji: '🌿',
        statusUntil: new Date(Date.now() + 86400000).toISOString(),
      },
    }));
    const data = profileCardData(useGame.getState());
    expect(data.displayName).toBe('Anonim Kutu');
    expect(data.handle).toBeNull();
    expect(data.anonymous).toBe(true);
    expect(profileCardShareText(data)).not.toContain('@deniz_k');
    expect(profileCardShareText(data)).toContain('Kutucuk');
  });

  it('süresi geçen durumu karta koymaz', () => {
    useGame.setState((state) => ({
      social: {
        ...state.social,
        statusText: 'eski durum',
        statusEmoji: '☕',
        statusUntil: new Date(Date.now() - 86400000).toISOString(),
      },
    }));
    expect(profileCardData(useGame.getState()).status).toBeNull();
  });

  it('boş profilde güvenli varsayılanlar döner', () => {
    useGame.setState((state) => ({
      social: { ...state.social, displayName: '', username: '', hidden: false, statusText: '', statusUntil: null },
    }));
    const data = profileCardData(useGame.getState());
    expect(data.displayName).toBe('Meraklı Kutu');
    expect(data.handle).toBeNull();
    expect(data.status).toBeNull();
    expect(data.badge).toBeNull();
    expect(data.stats.total).toBe(0);
    expect(profileCardShareText(data)).toContain('Kutucuk');
  });
});
