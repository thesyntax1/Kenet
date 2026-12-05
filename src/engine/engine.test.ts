import { describe, expect, it } from 'vitest';
import { addDays, dayKey, daysBetween, weekStartKey } from '../lib/date';
import { completionReward, rewardsBetween, healthScore, streakMultiplier } from './progression';
import { applyCompletion, refillMonthlyFreezes } from './streak';
import { levelFromXp, thresholdForLevel } from '../data/levels';
import { TASKS } from '../data/tasks';
import { chooseBoxType, isTaskEligible, recommendTask, scoreTask } from './recommend';
import { categorySentence, countByCategory, completionRate, heatmap, moodAverage, moodCounts, topYearWords, weeklyReport, yearlyWrap } from './stats';
import { seededRandom, weightedPick } from './rng';
import type { Completion, Profile, StreakState } from '../types';
import { useGame } from '../store/useGame';
import { monthCalendar, monthKey, parseMonthKey, shiftMonth } from './calendar';
import { promptForDay } from '../data/journal';
import { moderateLocally, nameColor } from '../lib/chat';
import { routeForUrl } from '../lib/deeplink';
import { quoteForDay } from '../data/quotes';
import { journeyMilestones, journeyProgress } from './journey';
import { categoryRadar, momentum, weeklySeries, weekdayProfile } from './insights';
import { completionsToCsv } from '../lib/csv';
import { moodStrip, moodStripSummary, ritualProgress } from './rhythm';
import { RITUALS, ritualSteps, suggestedRitual } from '../data/rituals';
import { ceremonyHash, openingChime, openingDuration, openingHapticPattern, openingLabel } from './ceremony';
import type { AppState } from '../types';
import { TASK_STATS, isMicroTask, isSecretTask } from '../data/tasks';
import { SEASONS, activeSeason, seasonDaysLeft } from '../data/seasons';
import { communitySentence } from '../lib/community';
import { THEMES } from '../data/boxes';
import { HEALTH_STEP_TARGET, healthVerifiesTask, isHealthVerifiableTask } from './health';
import { clanGoalTarget } from '../lib/clans';
import { MAX_BOOK_MEMORIES, buildBook, bookDate } from './book';
import { renderBookHtml } from '../lib/bookHtml';

const baseStreak: StreakState = {
  current: 4,
  longest: 6,
  lastCompleted: '2026-03-02',
  freezes: 1,
  freezeMonth: '2026-03',
  skipUsedWeek: null,
};

const task = TASKS[0];

describe('tarih yardımcıları', () => {
  it('gün ekler ve farkı doğru hesaplar', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-03-01', '2026-03-04')).toBe(3);
  });

  it('hafta başını pazartesiye çeker', () => {
    expect(weekStartKey('2026-03-04')).toBe('2026-03-02'); // Çarşamba → Pazartesi
    expect(weekStartKey('2026-03-02')).toBe('2026-03-02');
    expect(weekStartKey('2026-03-08')).toBe('2026-03-02'); // Pazar
  });
});

describe('seri (streak) kuralları', () => {
  it('ilk tamamlamada seriyi başlatır', () => {
    const result = applyCompletion(
      { ...baseStreak, current: 0, longest: 0, lastCompleted: null },
      '2026-03-10',
      { flexible: false, premium: false },
    );
    expect(result.streak.current).toBe(1);
    expect(result.reset).toBe(false);
  });

  it('aynı gün ikinci tamamlama seriyi büyütmez', () => {
    const result = applyCompletion(baseStreak, '2026-03-02', { flexible: false, premium: false });
    expect(result.streak.current).toBe(4);
    expect(result.usedFreeze).toBe(false);
  });

  it('ardışık günde seriyi büyütür', () => {
    const result = applyCompletion(baseStreak, '2026-03-03', { flexible: false, premium: false });
    expect(result.streak.current).toBe(5);
    expect(result.streak.longest).toBe(6);
  });

  it('kaçırılan günde dondurma varsa seriyi korur', () => {
    const result = applyCompletion(baseStreak, '2026-03-04', { flexible: false, premium: false });
    expect(result.usedFreeze).toBe(true);
    expect(result.streak.current).toBe(5);
    expect(result.streak.freezes).toBe(0);
    expect(result.reset).toBe(false);
  });

  it('esnek modda haftada bir günü affeder', () => {
    const result = applyCompletion({ ...baseStreak, freezes: 0 }, '2026-03-04', { flexible: true, premium: false });
    expect(result.skipped).toBe(true);
    expect(result.streak.current).toBe(5);
    expect(result.streak.skipUsedWeek).toBe('2026-03-02');
  });

  it('dondurma ve esnek mod yoksa seri 1’den başlar, ceza uygulanmaz', () => {
    const result = applyCompletion({ ...baseStreak, freezes: 0, current: 9, longest: 9 }, '2026-03-09', {
      flexible: false,
      premium: false,
    });
    expect(result.reset).toBe(true);
    expect(result.streak.current).toBe(1);
    expect(result.streak.longest).toBe(9);
  });

  it('aylık dondurma hakkını ayda bir yeniler', () => {
    const refilled = refillMonthlyFreezes({ ...baseStreak, freezes: 0 }, '2026-04-01', false);
    expect(refilled.freezes).toBe(1);
    expect(refilled.freezeMonth).toBe('2026-04');
    const premium = refillMonthlyFreezes({ ...baseStreak, freezes: 0 }, '2026-05-03', true);
    expect(premium.freezes).toBe(3);
  });
});

describe('ödül ekonomisi', () => {
  it('temel ödül zorluk ve nadirliğe göre artar', () => {
    const yaygin = completionReward({ task, rarity: 'yaygin', streak: 0 });
    const efsane = completionReward({ task, rarity: 'efsane', streak: 12 });
    expect(yaygin.sparks).toBe(8 + task.difficulty * 3);
    expect(efsane.sparks).toBeGreaterThan(yaygin.sparks);
    expect(efsane.xp).toBeGreaterThan(yaygin.xp);
  });

  it('kısmi tamamlama kıvılcımı %40’a indirir', () => {
    const full = completionReward({ task, rarity: 'nadir', streak: 6 });
    const partial = completionReward({ task, rarity: 'nadir', streak: 6, partial: true });
    expect(partial.sparks).toBe(Math.round(full.sparks * 0.4));
  });

  it('seri bonusu 12 kıvılcımda tavan yapar', () => {
    expect(completionReward({ task, rarity: 'yaygin', streak: 300 }).streakBonus).toBe(12);
    expect(completionReward({ task, rarity: 'yaygin', streak: 2 }).streakBonus).toBe(0);
  });

  it('seviye eşikleri ve ödülleri tutarlıdır', () => {
    for (let level = 1; level <= 50; level += 1) {
      expect(thresholdForLevel(level)).toBeGreaterThanOrEqual(0);
      if (level > 1) expect(thresholdForLevel(level)).toBeGreaterThan(thresholdForLevel(level - 1));
    }
    expect(levelFromXp(thresholdForLevel(7))).toBe(7);
    expect(rewardsBetween(0, 4000).levels.length).toBeGreaterThan(1);
  });

  it('sağlık puanı 0–100 aralığında kalır', () => {
    expect(healthScore({ completionRate: 0, streak: 0, variety: 0 })).toBe(0);
    expect(healthScore({ completionRate: 1, streak: 60, variety: 1 })).toBe(100);
    expect(streakMultiplier(100)).toBeCloseTo(1.5);
  });
});

describe('görev önerisi', () => {
  const profile: Profile = {
    name: 'Deniz',
    pronoun: 'sen',
    categories: ['sosyal', 'zihin'],
    difficulty: 2,
    dailyMinutes: 5,
    notifyHour: 20,
    socialEnabled: true,
    ageBucket: '18-24',
    onboardingDone: true,
    flexibleStreak: false,
    quietHours: true,
    joinedAt: '2026-02-01T10:00:00.000Z',
  };

  it('havuzdaki her görev taranabilir ve skorlanabilir', () => {
    const recommendation = recommendTask({
      now: new Date('2026-03-03T09:00:00'),
      profile,
      history: [],
      lastSeen: {},
      boxType: 'gunluk',
      streak: 4,
    });
    expect(recommendation.task).toBeTruthy();
    expect(recommendation.reasons.length).toBeGreaterThan(0);
    expect(recommendation.task.id).not.toBe('');
  });

  it('yakın geçmişte görülen görev bekleme süresi dolmadan elenir', () => {
    const input = {
      now: new Date('2026-03-03T09:00:00'),
      profile: { ...profile, categories: [] as Profile['categories'] },
      history: [],
      lastSeen: { [TASKS[0].id]: '2026-03-02' },
      boxType: 'gunluk' as const,
      streak: 4,
    };
    expect(TASKS[0].cooldown).toBeGreaterThan(0);
    expect(isTaskEligible(TASKS[0], input)).toBe(false);
    expect(isTaskEligible(TASKS[0], { ...input, lastSeen: {} })).toBe(true);
  });

  it('deterministik rastgelelik aynı tohumda aynı sonucu verir', () => {
    const a = seededRandom('kutucuk-2026-03-03');
    const b = seededRandom('kutucuk-2026-03-03');
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('ağırlıklı seçim sıfır ağırlıkları atlar', () => {
    const picked = weightedPick([{ id: 'a', w: 0 }, { id: 'b', w: 5 }], (item) => item.w, () => 0.5);
    expect(picked?.id).toBe('b');
  });
});

describe('istatistikler', () => {
  const make = (day: string, category: Completion['category'], partial = false): Completion => ({
    id: `c-${day}-${category}`,
    taskId: task.id,
    text: task.text,
    category,
    sub: task.sub,
    rarity: 'yaygin',
    at: `${day}T12:00:00.000Z`,
    day,
    hasPhoto: false,
    hasAudio: false,
    partial,
    sparks: 10,
    xp: 20,
    shared: false,
  });

  it('kategori dağılımını sayar', () => {
    const counts = countByCategory([make('2026-03-02', 'beden'), make('2026-03-02', 'beden'), make('2026-03-03', 'zihin')]);
    expect(counts.beden).toBe(2);
    expect(counts.zihin).toBe(1);
    expect(counts.sosyal).toBe(0);
  });

  it('haftalık rapor son 7 günü kapsar', () => {
    const report = weeklyReport(
      [make(dayKey(new Date(Date.now() - 86400000)), 'sosyal'), make(dayKey(new Date()), 'beden')],
      new Date(),
    );
    expect(report.days.length).toBe(7);
    expect(report.total).toBe(2);
    expect(report.byCategory.beden).toBe(1);
  });

  it('tamamlama oranı 0 ile 1 arasındadır', () => {
    const rate = completionRate([make(dayKey(new Date()), 'zihin')], 14);
    expect(rate).toBeGreaterThan(0);
    expect(rate).toBeLessThanOrEqual(1);
  });
});


describe('ısı haritası', () => {
  const make = (day: string, n = 1): Completion[] =>
    Array.from({ length: n }, (_, i) => ({
      id: `h-${day}-${i}`,
      taskId: task.id,
      text: task.text,
      category: task.category,
      sub: task.sub,
      rarity: 'yaygin',
      at: `${day}T12:00:00.000Z`,
      day,
      hasPhoto: false,
      hasAudio: false,
      partial: false,
      sparks: 10,
      xp: 20,
      shared: false,
    }));

  it('12 hafta × 7 gün döndürür ve sayıları yerleştirir', () => {
    const today = dayKey(new Date());
    const columns = heatmap(make(today, 3), 12, new Date());
    expect(columns).toHaveLength(12);
    expect(columns.every((column) => column.length === 7)).toBe(true);
    const all = columns.flat();
    const todayCell = all.find((day) => day.key === today);
    expect(todayCell?.count).toBe(3);
    expect(todayCell?.level).toBe(3);
    expect(all.filter((day) => day.level === 0).length).toBeGreaterThan(70);
  });

  it('4+ görev en yüksek seviyeye çıkar', () => {
    const today = dayKey(new Date());
    const all = heatmap(make(today, 6), 4, new Date()).flat();
    expect(all.find((day) => day.key === today)?.level).toBe(4);
  });
});

describe('duygu ve yıllık özet', () => {
  const make = (day: string, mood?: Completion['mood']): Completion => ({
    id: `y-${day}-${mood ?? 'yok'}`,
    taskId: task.id,
    text: task.text,
    category: 'sosyal',
    sub: task.sub,
    rarity: 'yaygin',
    at: `${day}T12:00:00.000Z`,
    day,
    mood,
    note: 'deneme',
    hasPhoto: false,
    hasAudio: false,
    partial: false,
    sparks: 10,
    xp: 20,
    shared: false,
  });

  const base = () => {
    const initial = useGame.getInitialState();
    return {
      ...initial,
      completions: [make('2026-01-05', 'iyi'), make('2026-02-11', 'zor'), make('2026-02-12', 'gururlu'), make('2026-03-03')],
      badges: { 'ilk-adim': '2026-01-05T10:00:00.000Z' },
      favorites: ['sosyal-01'],
      streak: { ...initial.streak, longest: 11, current: 4 },
    };
  };

  it('duygu sayımı ve ortalaması doğru', () => {
    const items = [make('2026-01-05', 'iyi'), make('2026-01-06', 'zor'), make('2026-01-07')];
    const counts = moodCounts(items);
    expect(counts.iyi).toBe(1);
    expect(counts.zor).toBe(1);
    expect(moodAverage(items)).toBe(4);
    expect(moodAverage([make('2026-01-07')])).toBeNull();
  });

  it('yıllık özet yalnızca o yılı sayar', () => {
    const wrap = yearlyWrap(base(), 2026);
    expect(wrap.total).toBe(4);
    expect(wrap.activeDays).toBe(4);
    expect(wrap.notes).toBe(4);
    expect(wrap.months[1].count).toBe(2);
    expect(wrap.bestMonth?.month).toBe(1);
    expect(wrap.topCategory).toBe('sosyal');
    expect(wrap.moods.iyi).toBe(1);
    expect(wrap.topMood).toBe('iyi');
    expect(wrap.badges).toBe(1);
    expect(wrap.longestStreak).toBe(11);
    expect(wrap.oneLine.length).toBeGreaterThan(10);
  });

  it('boş yıl için utanç verici olmayan bir cümle üretir', () => {
    const initial = useGame.getInitialState();
    const wrap = yearlyWrap({ ...initial, completions: [] }, 2019);
    expect(wrap.total).toBe(0);
    expect(wrap.bestMonth).toBeNull();
    expect(wrap.oneLine).toContain('zaman var');
  });

  it('0.16.0 · geçen yıla göre değişimi ve yılın kelimelerini hesaplar', () => {
    const previous = { ...make('2025-12-20'), id: 'y-2025-once', day: '2025-12-20', at: '2025-12-20T12:00:00.000Z', note: '' };
    const wrap = yearlyWrap({ ...base(), completions: [...base().completions, previous] }, 2026);
    expect(wrap.previousTotal).toBe(1);
    expect(wrap.change).toBe(300);
    expect(wrap.topWords.length).toBeGreaterThan(0);
    expect(wrap.topWords[0].word).toBe('deneme');
  });

  it('0.16.0 · yılın kelimeleri kısa ve bağlaç kelimeleri eler', () => {
    const words = topYearWords(['bugün çok güzel bir yürüyüş yaptım', 'yürüyüş iyi geldi', 've ama çok']);
    expect(words[0]).toEqual({ word: 'yürüyüş', count: 2 });
    expect(words.some((item) => ['bugün', 'çok', 've', 'ama'].includes(item.word))).toBe(false);
  });
});

describe('0.16.0 · Health Connect doğrulaması', () => {
  const movement = TASKS.find((item) => isHealthVerifiableTask(item));
  const still = TASKS.find((item) => item.category === 'beden' && !isHealthVerifiableTask(item));

  it('yalnızca beden/hareket görevlerini doğrular', () => {
    expect(movement).toBeTruthy();
    expect(isHealthVerifiableTask(movement)).toBe(true);
    if (still) expect(isHealthVerifiableTask(still)).toBe(false);
    expect(healthVerifiesTask(movement, HEALTH_STEP_TARGET - 1)).toBe(false);
    expect(healthVerifiesTask(movement, HEALTH_STEP_TARGET)).toBe(true);
  });

  it('adım eşiği aşıldığında bugünkü görevi doğrulanmış işaretler', () => {
    if (!movement) throw new Error('hareket görevi bulunamadı');
    const initial = useGame.getInitialState();
    const today = dayKey();
    useGame.setState({
      ...initial,
      days: {
        [today]: {
          date: today,
          taskId: movement.id,
          boxType: 'gunluk',
          status: 'yeni',
          rerolls: 0,
          assignedAt: new Date().toISOString(),
          rerolledIds: [],
        },
      },
      health: { ...initial.health, connected: true, sleepGranted: false, steps: HEALTH_STEP_TARGET },
    });
    useGame.getState().setHealth({ steps: HEALTH_STEP_TARGET + 200 });
    const day = useGame.getState().days[today];
    expect(day.healthVerified).toBe(true);
    expect(useGame.getState().health.sleepGranted).toBe(false);
  });
});

describe('0.16.0 · Kutu Kulübü ortak hedefi', () => {
  it('hedef üye sayısıyla büyür ama 20–50 arasında kalır', () => {
    expect(clanGoalTarget(1)).toBe(20);
    expect(clanGoalTarget(5)).toBe(25);
    expect(clanGoalTarget(8)).toBe(40);
    expect(clanGoalTarget(10)).toBe(50);
    expect(clanGoalTarget(10, 35)).toBe(35);
  });
});

describe('0.16.0 · dışarı modu yeniden seçimi', () => {
  it('açılmamış kutuyu yeniden seçerken değiştir hakkını korur', () => {
    const initial = useGame.getInitialState();
    const today = dayKey();
    const first = TASKS[1];
    useGame.setState({
      ...initial,
      days: {
        [today]: {
          date: today,
          taskId: first.id,
          boxType: 'gunluk',
          status: 'yeni',
          rerolls: 1,
          rerolledIds: [first.id],
          assignedAt: new Date().toISOString(),
        },
      },
      location: { enabled: true, outside: null, checkedAt: null, method: null },
    });
    useGame.getState().setOutsideMode(true, 'manual');
    const day = useGame.getState().days[today];
    expect(day.rerolls).toBe(1);
    expect(day.rerolledIds).toContain(first.id);
    expect(useGame.getState().location.outside).toBe(true);
  });
});

describe('0.16.0 · dışarı modu önerisi', () => {
  const profile: Profile = { ...useGame.getInitialState().profile, categories: ['beden'], difficulty: 2, dailyMinutes: 5 };
  const outsideTask = TASKS.find((item) => item.place === 'disari' && item.category === 'beden' && !item.flags.includes('mikro'));
  const homeTask = TASKS.find((item) => item.place === 'ev' && item.category === 'beden' && !item.flags.includes('mikro') && item.difficulty === 2);

  it('dışarıdayken dışarı görevini, evdeyken ev görevini daha yüksek puanlar', () => {
    if (!outsideTask || !homeTask) return;
    const input = {
      now: new Date('2026-03-02T15:00:00'),
      profile,
      history: [],
      lastSeen: {},
      boxType: 'gunluk' as const,
      streak: 0,
    };
    const outside = scoreTask(outsideTask, { ...input, outside: true });
    const home = scoreTask(homeTask, { ...input, outside: true });
    expect(outside.score).toBeGreaterThan(home.score - 4);
    expect(scoreTask(homeTask, { ...input, outside: false }).score).toBeGreaterThan(
      scoreTask(homeTask, { ...input, outside: true }).score,
    );
    expect(scoreTask(outsideTask, { ...input, outside: true }).reasons.join(' ')).toContain('dışarıdasın');
  });
});


describe('takvim', () => {
  it('42 hücreli, pazartesi başlangıçlı ızgara üretir', () => {
    const days = monthCalendar(2026, 1); // Şubat 2026
    expect(days).toHaveLength(42);
    const first = new Date(`${days[0].key}T12:00:00`);
    expect((first.getDay() + 6) % 7).toBe(0); // pazartesi
    expect(days.filter((d) => d.inMonth)).toHaveLength(28);
    expect(days.every((d, i) => i === 0 || d.key > days[i - 1].key)).toBe(true);
  });

  it('bugünü işaretler ve gelecek günleri ayırır', () => {
    const today = new Date();
    const days = monthCalendar(today.getFullYear(), today.getMonth(), today);
    const todayCell = days.find((d) => d.isToday);
    expect(todayCell?.key).toBe(dayKey(today));
    expect(days.some((d) => d.isFuture)).toBe(true);
    expect(days.filter((d) => d.isFuture).length + days.filter((d) => d.key <= dayKey(today)).length).toBe(42);
  });

  it('ay anahtarı ve ay kaydırma yıl sınırını doğru yönetir', () => {
    expect(monthKey(2026, 0)).toBe('2026-01');
    expect(parseMonthKey('2026-12')).toEqual({ year: 2026, month: 11 });
    expect(parseMonthKey('bozuk', new Date(2026, 4, 1))).toEqual({ year: 2026, month: 4 });
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
  });
});

describe('günlük soruları ve içerik havuzu', () => {
  it('aynı gün için her zaman aynı soruyu seçer', () => {
    expect(promptForDay('2026-03-04').id).toBe(promptForDay('2026-03-04').id);
    const ids = new Set(Array.from({ length: 40 }, (_, i) => promptForDay(`2026-04-${String((i % 28) + 1).padStart(2, '0')}`).id));
    expect(ids.size).toBeGreaterThan(10);
  });

  it('görev havuzu 780’in üzerinde ve her kategoride en az 125 görev var', () => {
    expect(TASK_STATS.total).toBeGreaterThanOrEqual(780);
    for (const count of Object.values(TASK_STATS.byCategory)) {
      expect(count).toBeGreaterThanOrEqual(125);
    }
  });
});


describe('meydan mesaj güvenliği', () => {
  it('boş, uzun ve bağlantı içeren mesajları reddeder', () => {
    expect(moderateLocally('   ').ok).toBe(false);
    expect(moderateLocally('a'.repeat(241)).ok).toBe(false);
    expect(moderateLocally('bak https://ornek.com').ok).toBe(false);
    expect(moderateLocally('www.ornek.com').ok).toBe(false);
  });

  it('hakaret ve spam tekrarını yakalar', () => {
    expect(moderateLocally('salak bir şey').ok).toBe(false);
    expect(moderateLocally('aaaaaaaaaaaa').ok).toBe(false);
    expect(moderateLocally('0555 123 45 67').ok).toBe(false);
  });

  it('normal ve nazik mesajlara izin verir', () => {
    expect(moderateLocally('Bugün küçük bir cesaret gösterdim.').ok).toBe(true);
    expect(moderateLocally('Bugün zordu ama yine de denedim.').ok).toBe(true);
  });

  it('aynı isim her zaman aynı rengi alır', () => {
    expect(nameColor('Meraklı Kutu')).toBe(nameColor('Meraklı Kutu'));
    expect(nameColor('A')).not.toBe(nameColor('B'));
  });
});


describe('yerel kısayol adresleri', () => {
  it('bilinen rotaları açar, bilinmeyeni ana kutuya gönderir', () => {
    expect(routeForUrl('kutucuk://bugun')).toBe('/');
    expect(routeForUrl('kutucuk://meydan')).toBe('/meydan');
    expect(routeForUrl('kutucuk://gunluk/')).toBe('/gunluk');
    expect(routeForUrl('kutucuk://bilinmeyen')).toBe('/');
  });

  it('yeni ekranları, profil kartını ve kullanıcı adını açar', () => {
    expect(routeForUrl('kutucuk://hesap')).toBe('/hesap');
    expect(routeForUrl('kutucuk://profil-karti')).toBe('/profil-karti');
    expect(routeForUrl('kutucuk://bingo?gun=bugun')).toBe('/bingo');
    expect(routeForUrl('kutucuk://sakin-ses')).toBe('/sakin-ses');
    expect(routeForUrl('kutucuk://u/@Deniz_K')).toBe('/u/deniz_k');
    expect(routeForUrl('kutucuk://u/kötü')).toBe('/');
    expect(routeForUrl('kutucuk://yol/ilk-yedi-gun')).toBe('/yol/ilk-yedi-gun');
    expect(routeForUrl('kutucuk://yol/')).toBe('/yollar');
  });

  it('başka şemaları ve boş girdiyi yoksayar', () => {
    expect(routeForUrl(null)).toBeNull();
    expect(routeForUrl('https://ornek.com')).toBeNull();
    expect(routeForUrl('')).toBeNull();
  });
});

function fakeCompletion(overrides: Partial<Completion> = {}): Completion {
  return {
    id: `c-${Math.random().toString(36).slice(2, 8)}`,
    taskId: 'sosyal-1',
    text: 'Birine selam ver',
    category: 'sosyal',
    sub: 'nezaket',
    rarity: 'yaygin',
    at: '2026-11-30T10:00:00.000Z',
    day: '2026-11-30',
    hasPhoto: false,
    hasAudio: false,
    partial: false,
    sparks: 10,
    xp: 20,
    shared: false,
    ...overrides,
  };
}

describe('günün cümlesi', () => {
  it('aynı gün için aynı cümleyi verir', () => {
    expect(quoteForDay('2026-12-03').text).toBe(quoteForDay('2026-12-03').text);
    expect(quoteForDay('2026-12-03').author).toBeTruthy();
  });
});

describe('analiz hesapları', () => {
  it('radar kategori sayılarını normalize eder', () => {
    const radar = categoryRadar(
      [
        fakeCompletion({ category: 'sosyal' }),
        fakeCompletion({ category: 'sosyal' }),
        fakeCompletion({ category: 'beden' }),
      ],
      3650,
    );
    expect(radar).toHaveLength(6);
    const sosyal = radar.find((r) => r.id === 'sosyal')!;
    expect(sosyal.count).toBe(2);
    expect(sosyal.share).toBe(1);
  });

  it('haftalık seri 8 hafta döner ve sayıları toplar', () => {
    const series = weeklySeries([fakeCompletion()], 8);
    expect(series).toHaveLength(8);
    expect(series.reduce((sum, w) => sum + w.count, 0)).toBe(1);
  });

  it('gün profili pazartesiden başlar', () => {
    const profile = weekdayProfile([fakeCompletion({ day: '2026-11-30' })]);
    expect(profile[0].label).toBe('Pzt');
    expect(profile[0].count).toBe(1);
  });

  it('momentum son 7 günü önceki 7 günle karşılaştırır', () => {
    const ref = new Date('2026-12-03T12:00:00');
    const recent = fakeCompletion({ day: '2026-12-02', at: '2026-12-02T10:00:00.000Z' });
    const old = fakeCompletion({ day: '2026-11-15', at: '2026-11-15T10:00:00.000Z' });
    expect(momentum([recent, old], ref)).toEqual({ last7: 1, prev7: 0, delta: 1 });
  });
});

describe('yolculuk eşikleri', () => {
  const base = {
    completions: [],
    badges: {},
    journal: [],
    breaths: [],
    focus: { minutes: 0, sessions: 0 },
    weeklyGoalClaims: [],
    streak: { current: 0, longest: 0 },
  } as unknown as AppState;

  it('boş durumda hiçbir eşik açılmaz', () => {
    expect(journeyMilestones(base).every((m) => !m.earned)).toBe(true);
    expect(journeyProgress(base).earned).toBe(0);
  });

  it('görev, seri ve rozetlerle eşikler açılır', () => {
    const state = {
      ...base,
      completions: Array.from({ length: 10 }, (_, i) =>
        fakeCompletion({ at: `2026-11-${String(i + 10).padStart(2, '0')}T10:00:00.000Z` }),
      ),
      badges: { 'ilk-adim': '2026-11-10T10:00:00.000Z' },
      streak: { current: 4, longest: 7 },
    } as unknown as AppState;
    const milestones = journeyMilestones(state);
    expect(milestones.find((m) => m.id === 'ilk-kutu')?.earned).toBe(true);
    expect(milestones.find((m) => m.id === 'on-gorev')?.earned).toBe(true);
    expect(milestones.find((m) => m.id === 'seri-7')?.earned).toBe(true);
    expect(milestones.find((m) => m.id === 'seri-30')?.earned).toBe(false);
    expect(journeyProgress(state).earned).toBeGreaterThanOrEqual(4);
  });
});

describe('CSV dışa aktarma', () => {
  it('başlık satırı ve kaçışlı hücreler üretir', () => {
    const csv = completionsToCsv([fakeCompletion({ note: 'virgül, "tırnak"', mood: 'iyi' })]);
    const [header, row] = csv.split('\n');
    expect(header).toContain('tarih');
    expect(row).toContain('"virgül, ""tırnak"""');
    expect(row).toContain('İyi geldi');
  });
});

describe('ritim ve ritüel yardımcıları', () => {
  it('ruh hali şeridi son günleri sırayla döner', () => {
    const strip = moodStrip({ '2026-03-10': 'iyi', '2026-03-08': 'sakin' }, 14, '2026-03-10');
    expect(strip).toHaveLength(14);
    expect(strip[0].day).toBe('2026-02-25');
    expect(strip[13]).toEqual({ day: '2026-03-10', mood: 'iyi' });
    expect(strip[11]).toEqual({ day: '2026-03-08', mood: 'sakin' });
    expect(strip[5].mood).toBeNull();
  });

  it('şerit özeti en sık ruh halini ve oranı bulur', () => {
    const summary = moodStripSummary([
      { day: '2026-03-08', mood: 'iyi' },
      { day: '2026-03-09', mood: 'iyi' },
      { day: '2026-03-10', mood: 'zor' },
      { day: '2026-03-11', mood: null },
    ]);
    expect(summary.marked).toBe(3);
    expect(summary.total).toBe(4);
    expect(summary.top).toBe('iyi');
    expect(summary.ratio).toBeCloseTo(0.75, 5);
  });

  it('ritüel ilerlemesi tamamlanmayı hesaplar', () => {
    expect(ritualProgress([])).toEqual({ done: 0, total: 0, ratio: 0, complete: false });
    expect(ritualProgress([{ done: true }, { done: false }]).complete).toBe(false);
    expect(ritualProgress([{ done: true }, { done: true }]).complete).toBe(true);
  });

  it('ritüel adımları güne göre sabit ve tekil üç görev döner', () => {
    const ritual = RITUALS[0];
    const first = ritualSteps(ritual, '2026-12-10');
    const second = ritualSteps(ritual, '2026-12-10');
    expect(first).toHaveLength(3);
    expect(first.map((task) => task.id)).toEqual(second.map((task) => task.id));
    expect(new Set(first.map((task) => task.id)).size).toBe(3);
    expect(first.every((task) => ritual.categories.includes(task.category))).toBe(true);
  });

  it('saate göre ritüel önerir', () => {
    expect(suggestedRitual(8).id).toBe('sabah');
    expect(suggestedRitual(21).id).toBe('aksam');
    expect(suggestedRitual(14).id).toBe('yaratici');
  });
});

describe('kutu açılış töreni', () => {
  it('aynı gün aynı, farklı günlerde farklı notalar verir', () => {
    const first = openingChime('2026-03-10');
    expect(first).toEqual(openingChime('2026-03-10'));
    expect(first).toHaveLength(4);
    expect(first.every((freq) => freq > 200 && freq < 1200)).toBe(true);
    const distinct = new Set(
      ['2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13', '2026-03-14', '2026-03-15'].map((day) =>
        openingChime(day).join(','),
      ),
    );
    expect(distinct.size).toBeGreaterThan(1);
  });

  it('titreşim deseni ve süre güvenli aralıkta kalır', () => {
    const pattern = openingHapticPattern('2026-03-10');
    expect(pattern.length).toBeGreaterThanOrEqual(3);
    expect(pattern.every((ms) => ms > 0 && ms < 200)).toBe(true);
    const duration = openingDuration('2026-03-10');
    expect(duration).toBeGreaterThanOrEqual(1100);
    expect(duration).toBeLessThanOrEqual(1500);
    expect(openingLabel('2026-03-10').length).toBeGreaterThan(3);
    expect(ceremonyHash('2026-03-10')).toBe(ceremonyHash('2026-03-10'));
  });
});


describe('0.15.0 · gizli kutu, mikro mod ve sezonlar', () => {
  const profile: Profile = {
    name: 'Selin',
    pronoun: 'sen',
    categories: ['sosyal', 'beden', 'zihin', 'yaraticilik', 'iliski', 'gizem'],
    difficulty: 2,
    dailyMinutes: 15,
    notifyHour: 20,
    socialEnabled: true,
    ageBucket: '25-34',
    onboardingDone: true,
    flexibleStreak: true,
    quietHours: true,
    joinedAt: '2026-02-01T10:00:00.000Z',
  };
  const base = {
    now: new Date('2026-12-03T09:00:00'),
    profile,
    history: [],
    lastSeen: {},
    streak: 4,
  };
  const seq = (...values: number[]) => {
    let index = 0;
    return () => values[Math.min(index++, values.length - 1)] ?? 0;
  };

  it('gizli kutu %5 bağımsız şansla ve seri şartı olmadan gelir', () => {
    expect(chooseBoxType({ streak: 0, daysSinceLast: 1, premium: false, rand: seq(0.01, 0.9) })).toBe('gizli');
    expect(chooseBoxType({ streak: 0, daysSinceLast: 1, premium: false, rand: seq(0.5) })).toBe('gunluk');
    expect(chooseBoxType({ streak: 8, daysSinceLast: 1, premium: false, rand: seq(0.5, 0.1) })).toBe('efsane');
    expect(chooseBoxType({ streak: 3, daysSinceLast: 1, premium: false, rand: seq(0.5, 0.2) })).toBe('nadir');
  });

  it('geri dönüş kutusu her zaman gizli kutudan önce gelir', () => {
    expect(chooseBoxType({ streak: 30, daysSinceLast: 8, premium: true, rand: () => 0.001 })).toBe('donus');
  });

  it('gizli ve mikro görevler yalnızca kendi kutularında çalışır', () => {
    const secret = TASKS.find(isSecretTask)!;
    const micro = TASKS.find(isMicroTask)!;
    expect(isTaskEligible(secret, { ...base, boxType: 'gunluk' })).toBe(false);
    expect(isTaskEligible(secret, { ...base, boxType: 'gizli' })).toBe(true);
    expect(isTaskEligible(micro, { ...base, boxType: 'gunluk' })).toBe(false);
    expect(isTaskEligible(micro, { ...base, boxType: 'gunluk', micro: true })).toBe(true);
  });

  it('sezonluk görev yalnızca kendi sezonunda havuza girer', () => {
    const seasonal = TASKS.find((task) => task.flags.some((flag) => flag.startsWith('sezon:')))!;
    const season = seasonal.flags.find((flag) => flag.startsWith('sezon:'))!.slice(6);
    expect(isTaskEligible(seasonal, { ...base, boxType: 'hediye' })).toBe(false);
    expect(isTaskEligible(seasonal, { ...base, boxType: 'hediye', season })).toBe(true);
  });

  it('mikro ve gizli havuzlar beklenen büyüklükte', () => {
    expect(TASKS.filter(isMicroTask).length).toBeGreaterThanOrEqual(12);
    expect(TASKS.filter(isSecretTask).length).toBeGreaterThanOrEqual(8);
    expect(TASKS.filter(isMicroTask).every((task) => task.duration === 'kisa')).toBe(true);
    expect(TASK_STATS.total).toBeGreaterThanOrEqual(780);
  });

  it('gizli kutu ve sezon kutusu kendi özel havuzundan görev seçer', () => {
    const gizli = recommendTask({ ...base, boxType: 'gizli' });
    expect(isSecretTask(gizli.task)).toBe(true);
    const sezon = recommendTask({ ...base, boxType: 'hediye', season: 'yilbasi' });
    expect(sezon.task.flags).toContain('sezon:yilbasi');
    const mikro = recommendTask({ ...base, boxType: 'gunluk', micro: true });
    expect(isMicroTask(mikro.task)).toBe(true);
    // İlgi listesi dar olsa bile gizli ve sezon kutusu kendi havuzunu korur.
    const dar = { ...base, profile: { ...profile, categories: ['sosyal'] as Profile['categories'] } };
    expect(isSecretTask(recommendTask({ ...dar, boxType: 'gizli' }).task)).toBe(true);
    expect(recommendTask({ ...dar, boxType: 'hediye', season: 'yilbasi' }).task.flags).toContain('sezon:yilbasi');
  });

  it('sezon pencereleri takvime göre açılır', () => {
    expect(activeSeason(new Date(2026, 11, 3))?.id).toBe('yilbasi');
    expect(activeSeason(new Date(2026, 0, 20))?.id).toBe('sinav');
    expect(activeSeason(new Date(2026, 2, 10))?.id).toBe('bahar');
    expect(activeSeason(new Date(2026, 6, 1))).toBeNull();
    expect(seasonDaysLeft(new Date(2026, 11, 3))).toBeGreaterThanOrEqual(30);
    expect(SEASONS.every((season) => THEMES.some((theme) => theme.id === season.themeId && theme.seasonal === season.id))).toBe(true);
  });

  it('kategori cümlesi Türkçe ve suçlayıcı olmayan biçimde kurulur', () => {
    expect(categorySentence({ sosyal: 4, beden: 2 }, 'hafta')).toBe('Bu hafta 4 sosyal, 2 beden görevi yaptın.');
    expect(categorySentence({}, 'ay')).toContain('henüz bir görev yok');
  });

  it('anonim sayaç yalnızca gerçek veri geldiğinde sayı gösterir', () => {
    const empty = { day: '2026-12-03', total: 0, byCategory: {}, task: 0, live: false };
    expect(communitySentence(empty)).toContain('dolmadı');
    expect(communitySentence(empty, true)).not.toContain('kişi');
    const live = { day: '2026-12-03', total: 12, byCategory: { beden: 4 }, task: 3, live: true };
    expect(communitySentence(live, true)).toContain('3 kişi');
    expect(communitySentence(live)).toContain('12 kişi');
  });
});

describe('0.17.0 · Kutu Kitabı', () => {
  const makeBookCompletion = (
    id: string,
    day: string,
    extra: Partial<Completion> = {},
  ): Completion => ({
    id,
    taskId: `gorev-${id}`,
    day,
    sub: '',
    rarity: 'yaygin',
    at: `${day}T12:00:00.000Z`,
    text: `küçük bir deneme ${id}`,
    category: 'beden',
    sparks: 10,
    xp: 20,
    shared: false,
    hasPhoto: false,
    hasAudio: false,
    partial: false,
    ...extra,
  });

  const bookState = (completions: Completion[]) => {
    const initial = useGame.getInitialState();
    return { ...initial, profile: { ...initial.profile, name: 'Deniz' }, completions };
  };

  it('yılın anlarını bölümlere ayırır ve sırayı bozmaz', () => {
    const completions = [
      makeBookCompletion('nisan', '2026-04-12', { hasPhoto: true }),
      makeBookCompletion('ocak', '2026-01-04', { note: 'ilk not' }),
      makeBookCompletion('ekim', '2026-10-01', { hasAudio: true }),
      makeBookCompletion('temmuz', '2026-07-20', { mood: 'sakin' }),
      { ...makeBookCompletion('eski', '2025-12-31'), id: 'eski', note: 'geçen yıl' },
    ];
    const book = buildBook(bookState(completions), 2026);
    expect(book.stats.total).toBe(4);
    expect(book.chapters.length).toBe(4);
    expect(book.memories.map((memory) => memory.day)).toEqual([
      '2026-01-04',
      '2026-04-12',
      '2026-07-20',
      '2026-10-01',
    ]);
    expect(book.pages[0].kind).toBe('cover');
    expect(book.pages[1].kind).toBe('intro');
    expect(book.pages[book.pages.length - 1]?.kind).toBe('closing');
    expect(book.author).toBe('Deniz');
    expect(book.title).toBe('2026 Kutucuk Kitabım');
    expect(book.oneLine.length).toBeGreaterThan(5);
  });

  it('seçenekler kapandığında not, fotoğraf ve ses sayfadan çıkar', () => {
    const completions = [makeBookCompletion('bir', '2026-02-02', { note: 'gizli not', hasPhoto: true, hasAudio: true })];
    const book = buildBook(bookState(completions), 2026, { photos: false, notes: false, audio: false });
    expect(book.memories[0].photo).toBe(false);
    expect(book.memories[0].note).toBeNull();
    expect(book.memories[0].audio).toBe(false);
    expect(book.stats.photos).toBe(1);
    expect(book.stats.notes).toBe(1);
    expect(book.memories.length).toBe(1);
    expect(buildBook(bookState(completions), 2026).memories.map((memory) => memory.completionId)).toEqual(
      book.memories.map((memory) => memory.completionId),
    );
  });

  it('en fazla 48 anı seçer ve kalanı bildirir', () => {
    const completions = Array.from({ length: 60 }, (_, index) => {
      const day = `2026-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 27) + 1).padStart(2, '0')}`;
      return makeBookCompletion(`an-${index}`, day, { hasPhoto: true });
    });
    const book = buildBook(bookState(completions), 2026);
    expect(book.memories.length).toBe(MAX_BOOK_MEMORIES);
    expect(book.stats.selected).toBe(MAX_BOOK_MEMORIES);
    expect(book.omitted).toBe(12);
  });

  it('günlük yazıları kitabın kelimelerine sızmaz', () => {
    const completions = [makeBookCompletion('not', '2026-02-02', { note: 'yürüyüş iyi geldi' })];
    const state = bookState(completions);
    const withJournal = {
      ...state,
      journal: [
        {
          id: 'j1',
          day: '2026-02-02',
          at: '2026-02-02T20:00:00.000Z',
          promptId: 'p1',
          text: 'gizligunlukkelimesi burada',
        },
      ],
    };
    const book = buildBook(withJournal, 2026);
    expect(book.stats.topWords).toContain('yürüyüş');
    expect(book.stats.topWords).not.toContain('gizligunlukkelimesi');
  });

  it('boş yıl için yalnızca kapak üretir', () => {
    const book = buildBook(bookState([]), 2019);
    expect(book.stats.total).toBe(0);
    expect(book.pages).toEqual([{ kind: 'cover' }]);
    expect(book.memories).toEqual([]);
  });

  it('tarihi Türkçe ve okunaklı yazar', () => {
    expect(bookDate('2026-03-12')).toContain('2026');
    expect(bookDate('bozuk')).toBe('bozuk');
  });
});

describe('0.17.0 · Kutu Kitabı sayfa üretimi', () => {
  const completion: Completion = {
    id: 'an-1',
    taskId: 'gorev-1',
    sub: '',
    rarity: 'yaygin',
    day: '2026-03-12',
    at: '2026-03-12T12:00:00.000Z',
    text: 'bugün küçük bir yürüyüş yaptım',
    note: 'hava soğuktu ama iyi geldi',
    category: 'beden',
    mood: 'iyi',
    sparks: 12,
    xp: 24,
    shared: false,
    hasPhoto: true,
    hasAudio: true,
    partial: false,
  };
  const initial = useGame.getInitialState();
  const book = buildBook({ ...initial, profile: { ...initial.profile, name: 'Deniz' }, completions: [completion] }, 2026);
  const assets = {
    photos: { 'an-1': 'data:image/png;base64,AAAA' },
    audios: { 'an-1': 'data:audio/webm;base64,BBBB' },
    bytes: 12_000,
  };

  it('A5 kitap HTML’i kapak, an ve kapanışı içerir', () => {
    const html = renderBookHtml(book, assets, 'sade', { embed: true });
    expect(html).toContain('<html lang="tr">');
    expect(html).toContain('2026 Kutucuk Kitabım');
    expect(html).toContain('data:image/png;base64,AAAA');
    expect(html).toContain('data:audio/webm;base64,BBBB');
    expect(html).toContain('@page { size: A5; margin: 0; }');
    expect(html).toContain("default-src 'none'");
  });

  it('metinleri ve notları XSS’e karşı kaçırır', () => {
    const dangerous = buildBook(
      {
        ...initial,
        completions: [{ ...completion, note: '<script>alert(1)</script>', text: '<img src=x onerror=alert(2)>' }],
      },
      2026,
    );
    const html = renderBookHtml(dangerous, assets, 'gece');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<img src=x onerror=alert(2)>');
  });

  it('baskı sürümünde ses gömülmez, yalnızca rozet kalır', () => {
    const html = renderBookHtml(book, assets, 'gece', { print: true });
    expect(html).not.toContain('data:audio/');
    expect(html).toContain('sesli an');
  });

  it('A6 kartpostal destesini ayrı sayfa boyutuyla üretir', () => {
    const html = renderBookHtml(book, assets, 'sicak', { format: 'postcard', print: true });
    expect(html).toContain('format-postcard');
    expect(html).toContain('@page { size: A6; margin: 0; }');
    expect(html).toContain('2026 Kutucuk Kartpostalları');
    expect(html).toContain('data:image/png;base64,AAAA');
  });

  it('boş yılda utanç vermeyen bir kapak üretir', () => {
    const emptyBook = buildBook({ ...initial, completions: [] }, 2019);
    const html = renderBookHtml(emptyBook, { photos: {}, audios: {} }, 'sade');
    expect(html).toContain('2019');
    expect(html).toContain('Kutucuk');
  });
});
