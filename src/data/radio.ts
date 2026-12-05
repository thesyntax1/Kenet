export type RadioKind = 'rain' | 'wind' | 'fire' | 'night';

export interface RadioPreset {
  id: RadioKind;
  name: string;
  desc: string;
  mark: string;
  color: string;
  soft: string;
}

/** 0.23.0 · Cihazda üretilen, dosya indirmeyen dört sakin ses. */
export const RADIO_PRESETS: RadioPreset[] = [
  { id: 'rain', name: 'Yağmur', desc: 'Cama vuran ince bir yağmur.', mark: '☂', color: '#7FB3C8', soft: 'rgba(127,179,200,0.12)' },
  { id: 'wind', name: 'Rüzgâr', desc: 'Açık bir arazide yavaş esinti.', mark: '≋', color: '#9CC8B8', soft: 'rgba(156,200,184,0.12)' },
  { id: 'fire', name: 'Ateş', desc: 'Küçük bir sobanın çıtırtısı.', mark: '△', color: '#E9B76B', soft: 'rgba(233,183,107,0.12)' },
  { id: 'night', name: 'Gece', desc: 'Uzak bir uğultu, derin bir nefes.', mark: '☾', color: '#A99BE0', soft: 'rgba(169,155,224,0.12)' },
];

export const RADIO_BY_ID: Record<string, RadioPreset> = Object.fromEntries(RADIO_PRESETS.map((preset) => [preset.id, preset]));
export const RADIO_TIMERS = [10, 20, 30, 60] as const;
