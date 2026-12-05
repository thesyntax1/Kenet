import { describe, expect, it } from 'vitest';
import { lanternMemory, lanternMemoryCount, lanternPool, relativeDayLabel } from './engine/lantern';
import { addDays, dayKey } from './lib/date';
import { useGame } from './store/useGame';
import type { Completion } from './types';

function completion(day: string, note: string, id = day): Completion {
  return {
    id,
    taskId: `task-${id}`,
    text: 'Eski bir günün küçük görevi',
    category: 'beden',
    sub: 'test',
    rarity: 'yaygin',
    at: `${day}T12:00:00.000Z`,
    day,
    note: note || undefined,
    hasPhoto: false,
    hasAudio: false,
    partial: false,
    sparks: 0,
    xp: 0,
    shared: false,
  };
}

describe('anı feneri', () => {
  it('yalnızca bir haftadan eski anılara bakar', () => {
    const today = dayKey();
    const state = useGame.getInitialState();
    const old = completion(addDays(today, -30), 'O gün yağmur vardı.');
    const fresh = completion(addDays(today, -3), 'Dün yazdım.');
    const pool = lanternPool({ ...state, completions: [old, fresh] });
    expect(pool).toHaveLength(1);
    expect(pool[0].id).toBe(old.id ? `gorev-${old.id}` : '');
    expect(pool[0].body).toContain('yağmur');
    expect(lanternMemoryCount({ ...state, completions: [old, fresh] })).toBe(1);
  });

  it('notsuz eski görevler de feneri boş bırakmaz', () => {
    const state = useGame.getInitialState();
    const plain = completion(addDays(dayKey(), -12), '');
    const pool = lanternPool({ ...state, completions: [plain] });
    expect(pool).toHaveLength(1);
    expect(pool[0].kind).toBe('gorev');
    expect(lanternMemory({ ...state, completions: [plain] })).toBeTruthy();
  });

  it('aynı gün aynı anıyı seçer', () => {
    const state = useGame.getInitialState();
    const list = [completion(addDays(dayKey(), -20), 'yirmi gün', 'a'), completion(addDays(dayKey(), -40), 'kırk gün', 'b')];
    const withMemories = { ...state, completions: list };
    const first = lanternMemory(withMemories);
    const second = lanternMemory(withMemories);
    expect(first?.id).toBe(second?.id);
  });

  it('günlük ve açılmış kapsüller de anı havuzunda', () => {
    const state = useGame.getInitialState();
    const today = dayKey();
    const withExtras = {
      ...state,
      journal: [
        { id: 'j1', day: addDays(today, -10), at: `${addDays(today, -10)}T20:00:00.000Z`, promptId: 'minnet', text: 'Bugün birine teşekkür ettim.' },
      ],
      capsules: [
        {
          id: 'c1',
          title: 'Gelecekten',
          body: 'Umarım iyisindir.',
          createdAt: `${addDays(today, -50)}T10:00:00.000Z`,
          openAt: addDays(today, -20),
          openedAt: `${addDays(today, -20)}T10:00:00.000Z`,
        },
      ],
    };
    const pool = lanternPool(withExtras);
    expect(pool.map((memory) => memory.kind).sort()).toEqual(['gunluk', 'kapsul']);
  });

  it('zaman etiketleri yumuşak ve Türkçe', () => {
    const today = dayKey();
    expect(relativeDayLabel(addDays(today, -3))).toBe('3 gün önce');
    expect(relativeDayLabel(addDays(today, -10))).toBe('1 hafta önce');
    expect(relativeDayLabel(addDays(today, -65))).toBe('2 ay önce');
    expect(relativeDayLabel(addDays(today, -400))).toBe('geçen yıl');
    expect(relativeDayLabel(addDays(today, -800))).toBe('2 yıl önce');
  });
});

describe('feneri yakmak', () => {
  it('boş fener yanmaz', () => {
    useGame.getState().resetAll();
    const outcome = useGame.getState().lightLantern();
    expect(outcome.ok).toBe(false);
    expect(outcome.reward).toBe(0);
    expect(useGame.getState().lanternNights).toHaveLength(0);
  });

  it('gecede bir kez yanar, kıvılcım yazar ve rozet verir', () => {
    useGame.getState().resetAll();
    useGame.setState({ completions: [completion(addDays(dayKey(), -30), 'O gün küçük bir şey oldu.')] });
    const before = useGame.getState().economy.sparks;
    const first = useGame.getState().lightLantern();
    expect(first.ok).toBe(true);
    expect(first.reward).toBe(5);
    expect(useGame.getState().lanternNights).toContain(dayKey());
    expect(useGame.getState().economy.sparks).toBe(before + 5);
    expect(useGame.getState().badges['fener-ilk']).toBeTruthy();

    const second = useGame.getState().lightLantern();
    expect(second.ok).toBe(false);
    expect(useGame.getState().economy.sparks).toBe(before + 5);
  });

  it('otuz gece rozeti ve yedek temizliği', () => {
    useGame.getState().resetAll();
    const nights = Array.from({ length: 30 }, (_, index) => addDays(dayKey(), -index));
    useGame.setState({ lanternNights: nights });
    expect(useGame.getState().syncBadges()).toContain('fener-30');

    const state = useGame.getState();
    const outcome = useGame.getState().importState({
      profile: state.profile,
      economy: state.economy,
      lanternNights: ['2026-12-01', 'bozuk', 7, '2026-12-01'],
    });
    expect(outcome.ok).toBe(true);
    expect(useGame.getState().lanternNights).toEqual(['2026-12-01']);
  });
});
