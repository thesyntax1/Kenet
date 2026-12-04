import { describe, expect, it } from 'vitest';
import { CARD_BY_ID, CARD_DECK, CARD_FAMILIES, cardForDay } from './data/cards';
import { BADGES } from './data/badges';
import { CAPSULE_DAY_OPTIONS, capsuleCountdown, isCapsuleReady } from './data/capsules';
import { gardenStage, gardenState } from './engine/garden';
import { addDays, dayKey } from './lib/date';
import { useGame } from './store/useGame';

describe('küçük kartlar', () => {
  it('deste 52 benzersiz karttan ve dört aileden oluşur', () => {
    expect(CARD_DECK).toHaveLength(52);
    expect(new Set(CARD_DECK.map((card) => card.id)).size).toBe(52);
    for (const family of Object.keys(CARD_FAMILIES)) {
      expect(CARD_DECK.filter((card) => card.family === family)).toHaveLength(13);
    }
    for (const card of CARD_DECK) expect(CARD_BY_ID[card.id]).toBe(card);
    expect(BADGES.length).toBeGreaterThanOrEqual(97);
  });

  it('günün kartı deterministik ve gün değişince değişebilir', () => {
    expect(cardForDay('2026-12-03').id).toBe(cardForDay('2026-12-03').id);
    const ids = new Set(Array.from({ length: 30 }, (_, index) => cardForDay(addDays('2026-12-01', index)).id));
    expect(ids.size).toBeGreaterThan(5);
  });

  it('günlük kart çekilir, aynı gün değişmez ve koleksiyona eklenir', () => {
    useGame.getState().resetAll();
    const first = useGame.getState().drawDailyCard();
    expect(first.ok).toBe(true);
    expect(CARD_BY_ID[first.cardId ?? '']).toBeTruthy();
    const today = dayKey();
    const savedId = useGame.getState().dailyCards[today];
    const second = useGame.getState().drawDailyCard();
    expect(second.cardId).toBe(savedId);
    expect(useGame.getState().toggleSavedCard(savedId)).toBe(true);
    expect(useGame.getState().savedCards).toContain(savedId);
    expect(useGame.getState().toggleSavedCard(savedId)).toBe(false);
    expect(useGame.getState().savedCards).not.toContain(savedId);
  });
});

describe('zaman kapsülü', () => {
  it('kapsül kapatılır, zamanı gelmeden açılmaz', () => {
    useGame.getState().resetAll();
    const outcome = useGame.getState().sealCapsule({ title: 'Yarınki bana', body: 'Bugün küçük bir adım attım.', days: 7 });
    expect(outcome.ok).toBe(true);
    const capsule = useGame.getState().capsules[0];
    expect(capsule.openAt).toBe(addDays(dayKey(), 7));
    expect(isCapsuleReady(capsule.openAt)).toBe(false);
    expect(capsuleCountdown(capsule.openAt)).toContain('gün kaldı');
    expect(useGame.getState().openCapsule(capsule.id).ok).toBe(false);
    expect(useGame.getState().capsules[0].openedAt).toBeUndefined();
  });

  it('açılma günü gelen kapsül açılır ve arşivde kalır', () => {
    useGame.getState().resetAll();
    const outcome = useGame.getState().sealCapsule({ title: '', body: 'Gelecekteki ben, iyi misin?', days: 30 });
    expect(outcome.ok).toBe(true);
    const capsule = useGame.getState().capsules[0];
    useGame.setState({ capsules: [{ ...capsule, openAt: dayKey() }] });
    expect(useGame.getState().openCapsule(capsule.id).ok).toBe(true);
    expect(useGame.getState().capsules[0].openedAt).toBeTruthy();
    expect(useGame.getState().openCapsule(capsule.id).ok).toBe(true);
  });

  it('boş mektup mühürlenmez ve süre seçenekleri sabit', () => {
    useGame.getState().resetAll();
    expect(useGame.getState().sealCapsule({ title: '', body: 'kısa', days: 7 }).ok).toBe(false);
    expect(CAPSULE_DAY_OPTIONS).toEqual([7, 30, 90, 365]);
  });
});

describe('küçük bahçe', () => {
  it('görev sayısı büyüdükçe bitki olgunlaşır', () => {
    expect(gardenStage(0)).toBe(0);
    expect(gardenStage(1)).toBe(1);
    expect(gardenStage(3)).toBe(2);
    expect(gardenStage(6)).toBe(3);
    expect(gardenStage(10)).toBe(4);
  });

  it('boş bahçe toprak dinleniyor der', () => {
    const garden = gardenState([]);
    expect(garden.total).toBe(0);
    expect(garden.activeCategories).toBe(0);
    expect(garden.label).toContain('toprak');
    expect(garden.plants).toHaveLength(6);
  });
});
