import { describe, expect, it } from 'vitest';
import { careerRecords, nextCareerMilestone } from './engine/records';
import { addDays, dayKey, weekStartKey } from './lib/date';
import { useGame } from './store/useGame';
import type { Completion } from './types';

function completion(day: string, taskId: string, category: Completion['category'], id = `${taskId}-${day}`): Completion {
  return {
    id,
    taskId,
    text: 'Küçük bir görev',
    category,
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

describe('kişisel rekorlar', () => {
  it('en iyi günü, haftayı, alanı ve en uzun odağı bulur', () => {
    useGame.getState().resetAll();
    const today = dayKey();
    const lastWeek = addDays(weekStartKey(today), -7);
    useGame.setState({
      completions: [
        completion(today, 'a', 'beden', '1'),
        completion(today, 'b', 'beden', '2'),
        completion(addDays(today, -1), 'c', 'sosyal', '3'),
        completion(lastWeek, 'd', 'sosyal', '4'),
        completion(addDays(lastWeek, 1), 'e', 'sosyal', '5'),
        completion(addDays(lastWeek, 2), 'f', 'zihin', '6'),
        completion(addDays(lastWeek, 3), 'g', 'zihin', '7'),
      ],
      focusLog: [
        { id: 'f1', at: `${today}T10:00:00.000Z`, day: today, minutes: 25, taskText: 'odak' },
        { id: 'f2', at: `${today}T11:00:00.000Z`, day: today, minutes: 45, taskText: 'odak' },
      ],
    });
    const records = careerRecords(useGame.getState());
    expect(records.bestDay).toEqual({ day: today, count: 2 });
    expect(records.bestWeek).toEqual({ week: lastWeek, count: 4 });
    expect(records.topCategory).toEqual({ id: 'sosyal', label: 'Sosyal', count: 3 });
    expect(records.longestFocus).toBe(45);
    expect(records.activeCategories).toBe(3);
  });

  it('boş durumda güvenli varsayılanlar döner', () => {
    useGame.getState().resetAll();
    const records = careerRecords(useGame.getState());
    expect(records.bestDay).toBeNull();
    expect(records.bestWeek).toBeNull();
    expect(records.topCategory).toBeNull();
    expect(records.longestFocus).toBe(0);
    expect(records.activeCategories).toBe(0);
  });

  it('sıradaki eşiği ve kalanı hesaplar', () => {
    expect(nextCareerMilestone(0)).toMatchObject({ target: 5, remaining: 5, progress: 0 });
    expect(nextCareerMilestone(4)).toMatchObject({ target: 5, remaining: 1 });
    expect(nextCareerMilestone(7)).toMatchObject({ target: 10, remaining: 3 });
    expect(nextCareerMilestone(120)).toMatchObject({ target: 250, remaining: 130 });
    expect(nextCareerMilestone(5000)).toBeNull();
  });
});
