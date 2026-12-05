import { describe, expect, it } from 'vitest';
import { PROFILE_BACKDROPS, backdropById } from './data/profileLooks';
import { BIO_MAX, STATUS_MAX, activeStatus, cleanBio, cleanDisplayName, cleanStatusText, newAccountToken, normalizeUsername, usernameProblem } from './lib/account';
import { careerFromUnknown, careerStats } from './engine/career';
import { addDays, dayKey, weekStartKey } from './lib/date';
import { profileLink } from './lib/share';
import { useGame } from './store/useGame';
import type { Completion } from './types';

function completion(day: string, taskId: string, id = `${taskId}-${day}`): Completion {
  return {
    id,
    taskId,
    text: 'Küçük bir görev',
    category: 'beden',
    sub: 'test',
    rarity: 'yaygin',
    at: `${day}T12:00:00.000Z`,
    day,
    hasPhoto: false,
    hasAudio: false,
    partial: false,
    sparks: 0,
    xp: 0,
    shared: false,
  };
}

describe('hesap alanları', () => {
  it('kullanıcı adını normalize eder ve kuralları uygular', () => {
    expect(normalizeUsername('  @Gece_Yolcusu ')).toBe('gece_yolcusu');
    expect(usernameProblem('')).toBeNull();
    expect(usernameProblem('gece_yolcusu')).toBeNull();
    expect(usernameProblem('ab')).toContain('3–20');
    expect(usernameProblem('gece-yolcusu')).toContain('küçük harf');
    expect(usernameProblem('kutucuk')).toContain('ayrılmış');
  });

  it('hesap anahtarı uzun ve rastgeledir', () => {
    const first = newAccountToken();
    expect(first).toMatch(/^hesap_[0-9a-f]{36}$/);
    expect(newAccountToken()).not.toBe(first);
  });

  it('profil bağlantısını kullanıcı adından üretir', () => {
    expect(profileLink(' @Deniz_K ')).toMatch(/\/u\/deniz_k$/);
  });

  it('kısa durumu temizler, yedi gün açar ve kapatır', () => {
    useGame.getState().resetAll();
    useGame.getState().setStatus('  bugün   yavaş bir gün ', '☕');
    expect(useGame.getState().social.statusText).toBe('bugün yavaş bir gün');
    expect(useGame.getState().social.statusEmoji).toBe('☕');
    const active = activeStatus(useGame.getState().social);
    expect(active?.text).toBe('bugün yavaş bir gün');
    expect(active?.emoji).toBe('☕');
    expect(Date.parse(active!.until)).toBeGreaterThan(Date.now() + 6 * 86400000);

    useGame.getState().setStatus('', '☕');
    expect(useGame.getState().social.statusText).toBe('');
    expect(useGame.getState().social.statusUntil).toBeNull();
    expect(activeStatus(useGame.getState().social)).toBeNull();
    expect(cleanStatusText('a'.repeat(100))).toHaveLength(STATUS_MAX);
  });

  it('süresi geçen durumu göstermez', () => {
    useGame.getState().resetAll();
    useGame.setState((state) => ({
      social: { ...state.social, statusText: 'eski durum', statusEmoji: '🌙', statusUntil: '2020-01-01T00:00:00.000Z' },
    }));
    expect(activeStatus(useGame.getState().social)).toBeNull();
  });

  it('görünen ad ve biyografiyi temizler', () => {
    expect(cleanDisplayName('  Deniz   K. ')).toBe('Deniz K.');
    expect(cleanBio('  Bir\n\n\n\ncümle  ')).toBe('Bir\n\ncümle');
    expect(cleanBio('a'.repeat(300))).toHaveLength(BIO_MAX);
    expect(backdropById('bozuk').id).toBe('safak');
    expect(new Set(PROFILE_BACKDROPS.map((item) => item.id)).size).toBe(PROFILE_BACKDROPS.length);
  });

  it('kariyer özetini cihazdaki verilerden hesaplar', () => {
    useGame.getState().resetAll();
    const today = dayKey();
    const previousWeek = weekStartKey(addDays(today, -8));
    useGame.setState({
      completions: [
        completion(today, 'a', '1'),
        completion(today, 'a', '2'),
        completion(today, 'b', '3'),
        completion(previousWeek, 'c', '4'),
        completion(previousWeek, 'c', '5'),
      ],
      focus: { minutes: 90, sessions: 3 },
      paths: {
        active: null,
        history: [
          { pathId: 'ilk-yedi-gun', startedAt: '2026-01-01', completed: [] },
          { pathId: 'sakin-zihin', startedAt: '2026-02-01', completed: [], finishedAt: '2026-02-07' },
        ],
      },
      dailyCards: { [today]: 'cesaret-1', [addDays(today, -1)]: 'cesaret-2' },
      profile: { ...useGame.getState().profile, joinedAt: `${addDays(today, -10)}T10:00:00.000Z` },
    });
    const career = careerStats(useGame.getState());
    expect(career.total).toBe(5);
    expect(career.distinct).toBe(3);
    expect(career.activeDays).toBe(2);
    expect(career.bestWeek).toBe(3);
    expect(career.focusMinutes).toBe(90);
    expect(career.pathsCompleted).toBe(1);
    expect(career.cards).toBe(2);
    expect(career.joinedDays).toBe(11);
    expect(career.badgesTotal).toBe(101);
  });

  it('sunucudan gelen kariyer değerlerini sınırlar', () => {
    const career = careerFromUnknown({ total: '12', longestStreak: -5, badges: 9999, cards: 900, xp: 'abc' });
    expect(career.total).toBe(12);
    expect(career.longestStreak).toBe(0);
    expect(career.badges).toBe(101);
    expect(career.cards).toBe(52);
    expect(career.xp).toBe(0);
  });
});

describe('hesap güncelleme', () => {
  it('ad, biyografi, fon ve yalnızca kazanılmış rozeti yazar', () => {
    useGame.getState().resetAll();
    useGame.setState({ badges: { 'ilk-adim': '2026-01-01T00:00:00.000Z' } });
    useGame.getState().updateAccount({
      displayName: '  Yeni   Ad ',
      username: ' @Yeni_Ad ',
      bio: '  Kısa bir cümle.  ',
      backdrop: 'deniz',
      showcaseBadge: 'ilk-adim',
    });
    expect(useGame.getState().social.displayName).toBe('Yeni Ad');
    expect(useGame.getState().profile.name).toBe('Yeni Ad');
    expect(useGame.getState().social.username).toBe('yeni_ad');
    expect(useGame.getState().social.bio).toBe('Kısa bir cümle.');
    expect(useGame.getState().social.backdrop).toBe('deniz');
    expect(useGame.getState().social.showcaseBadge).toBe('ilk-adim');

    useGame.getState().updateAccount({ showcaseBadge: 'bingo-tam', username: 'Büyük Harf' });
    expect(useGame.getState().social.showcaseBadge).toBeNull();
    expect(useGame.getState().social.username).toBe('yeni_ad');
    expect(useGame.getState().social.backdrop).toBe('deniz');
  });

  it('yeniden başla hesap anahtarını ve kullanıcı adını korur', () => {
    useGame.getState().resetAll();
    useGame.getState().updateAccount({ displayName: 'Kalıcı Ad', username: 'kalici_ad', bio: 'kısa not', backdrop: 'orman' });
    const device = useGame.getState().social.deviceId;
    const token = useGame.getState().social.accountToken;
    useGame.getState().resetAll();
    expect(useGame.getState().social.deviceId).toBe(device);
    expect(useGame.getState().social.accountToken).toBe(token);
    expect(useGame.getState().social.username).toBe('kalici_ad');
    expect(useGame.getState().social.bio).toBe('kısa not');
    expect(useGame.getState().social.backdrop).toBe('orman');
  });

  it('hesap silme yerel kimliği ve ilerlemeyi sıfırlar', () => {
    useGame.getState().resetAll();
    const oldDevice = useGame.getState().social.deviceId;
    const oldToken = useGame.getState().social.accountToken;
    useGame.getState().updateAccount({ displayName: 'Silinecek', username: 'silinecek' });
    useGame.setState({ completions: [completion(dayKey(), 'a')] });
    useGame.getState().deleteAccountLocal();
    expect(useGame.getState().social.deviceId).not.toBe(oldDevice);
    expect(useGame.getState().social.accountToken).not.toBe(oldToken);
    expect(useGame.getState().completions).toHaveLength(0);
    expect(useGame.getState().social.username).toBe('');
    expect(useGame.getState().profile.onboardingDone).toBe(false);
  });

  it('yedek geri yüklerken sosyal alanları temizler', () => {
    useGame.getState().resetAll();
    const state = useGame.getState();
    const outcome = useGame.getState().importState({
      profile: { ...state.profile, name: 'Geri Dönen' },
      economy: state.economy,
      social: {
        ...state.social,
        username: 'BÜYÜK HARF',
        bio: 'x'.repeat(300),
        backdrop: 'bozuk-fon',
        accountToken: 'kısa',
        statusText: 'x'.repeat(100),
        statusEmoji: '☕',
        statusUntil: 'bozuk-tarih',
      },
    });
    expect(outcome.ok).toBe(true);
    expect(useGame.getState().social.username).toBe('');
    expect(useGame.getState().social.bio).toHaveLength(BIO_MAX);
    expect(useGame.getState().social.backdrop).toBe('safak');
    expect(useGame.getState().social.accountToken).toBe(state.social.accountToken);
    expect(useGame.getState().social.statusText).toHaveLength(STATUS_MAX);
    expect(useGame.getState().social.statusUntil).toBeNull();
    expect(useGame.getState().social.displayName).toBe('Geri Dönen');
    expect(useGame.getState().profile.name).toBe('Geri Dönen');
  });
});
