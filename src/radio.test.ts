import { describe, expect, it } from 'vitest';
import { RADIO_BY_ID, RADIO_PRESETS, RADIO_TIMERS } from './data/radio';
import { RadioEngine } from './lib/radio';

describe('sakin ses', () => {
  it('dört benzersiz ses ve sabit zamanlayıcı seçenekleri', () => {
    expect(RADIO_PRESETS).toHaveLength(4);
    expect(new Set(RADIO_PRESETS.map((preset) => preset.id)).size).toBe(4);
    for (const preset of RADIO_PRESETS) {
      expect(RADIO_BY_ID[preset.id]).toBe(preset);
      expect(preset.mark.length).toBeGreaterThan(0);
      expect(preset.desc.length).toBeGreaterThan(10);
    }
    expect(RADIO_TIMERS).toEqual([10, 20, 30, 60]);
  });

  it('ses bağlamı yokken motor sessizce durur', () => {
    const engine = new RadioEngine();
    expect(() => engine.stop()).not.toThrow();
    expect(() => engine.setVolume(0.2)).not.toThrow();
  });
});
