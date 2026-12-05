import { describe, expect, it } from 'vitest';
import { REMINDER_LINES, dailyReminderBody, reminderBodyForHour, reminderPhase } from './lib/reminders';

describe('saate göre hatırlatma metinleri', () => {
  it('günün dört dilimini doğru ayırır', () => {
    expect(reminderPhase(4)).toBe('gece');
    expect(reminderPhase(5)).toBe('sabah');
    expect(reminderPhase(11)).toBe('sabah');
    expect(reminderPhase(12)).toBe('gunduz');
    expect(reminderPhase(17)).toBe('gunduz');
    expect(reminderPhase(18)).toBe('aksam');
    expect(reminderPhase(22)).toBe('aksam');
    expect(reminderPhase(23)).toBe('gece');
    expect(reminderPhase(0)).toBe('gece');
  });

  it('seçilen saatin diliminden bir cümle döner', () => {
    const day = new Date(2026, 4, 12, 9, 0, 0);
    expect(REMINDER_LINES.sabah).toContain(reminderBodyForHour(8, day));
    expect(REMINDER_LINES.gunduz).toContain(reminderBodyForHour(14, day));
    expect(REMINDER_LINES.aksam).toContain(reminderBodyForHour(21, day));
    expect(REMINDER_LINES.gece).toContain(reminderBodyForHour(2, day));
  });

  it('aynı gün aynı, ertesi gün farklı bir cümle verir', () => {
    const first = new Date(2026, 0, 10, 9, 0, 0);
    const same = new Date(2026, 0, 10, 10, 0, 0);
    const next = new Date(2026, 0, 11, 9, 0, 0);
    expect(dailyReminderBody(first)).toBe(dailyReminderBody(same));
    expect(dailyReminderBody(first)).not.toBe(dailyReminderBody(next));
  });
});
