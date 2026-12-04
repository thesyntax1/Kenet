import { describe, expect, it } from 'vitest';
import {
  ensureFocusNotificationPermission,
  formatFocusClock,
  pauseFocusLive,
  readFocusLive,
  startFocusLive,
  stopFocusLive,
} from '../lib/focus';

describe('odak sayacı köprüsü', () => {
  it('süreyi mm:ss biçiminde gösterir', () => {
    expect(formatFocusClock(0)).toBe('00:00');
    expect(formatFocusClock(59)).toBe('00:59');
    expect(formatFocusClock(600)).toBe('10:00');
    expect(formatFocusClock(1800)).toBe('30:00');
    expect(formatFocusClock(-4)).toBe('00:00');
  });

  it('web’de sessizce çalışır; yerel katman yoksa hata fırlatmaz', async () => {
    await expect(startFocusLive(600, 600, 'On dakika yürü')).resolves.toBe(false);
    await expect(pauseFocusLive(300, 'On dakika yürü')).resolves.toBeUndefined();
    await expect(stopFocusLive()).resolves.toBeUndefined();
    await expect(ensureFocusNotificationPermission()).resolves.toBe(false);
    await expect(readFocusLive()).resolves.toMatchObject({ active: false, running: false, remaining: 0 });
  });
});
