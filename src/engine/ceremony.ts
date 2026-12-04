import { dayKey } from '../lib/date';

/**
 * Kutu açılış töreni. Her gün aynı sesi duymak bir süre sonra görünmez olur;
 * bu yüzden gün anahtarından türetilen küçük bir varyasyon kullanıyoruz.
 * Müzik değil: dört yumuşak nota ve kısa bir titreşim deseni.
 */
const CHIMES: number[][] = [
  [392.0, 523.25, 659.25, 783.99],
  [440.0, 554.37, 659.25, 880.0],
  [349.23, 440.0, 523.25, 698.46],
  [493.88, 587.33, 739.99, 987.77],
  [329.63, 415.3, 493.88, 659.25],
  [523.25, 622.25, 783.99, 932.33],
];

const HAPTIC_PATTERNS: number[][] = [
  [10, 34, 12, 34, 26],
  [8, 26, 10, 42, 18],
  [12, 40, 10, 30, 34],
];

export function ceremonyHash(day: string): number {
  let hash = 2166136261;
  for (const char of day) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/** Günün açılış notaları (Hz). Aynı gün her zaman aynı, ertesi gün başka. */
export function openingChime(day: string = dayKey()): number[] {
  return CHIMES[ceremonyHash(`${day}:chime`) % CHIMES.length];
}

export function openingHapticPattern(day: string = dayKey()): number[] {
  return HAPTIC_PATTERNS[ceremonyHash(`${day}:haptic`) % HAPTIC_PATTERNS.length];
}

/** Açılış animasyonunun süresi: 1,1–1,5 sn arası, güne göre hafif değişir. */
export function openingDuration(day: string = dayKey()): number {
  return 1120 + (ceremonyHash(`${day}:duration`) % 4) * 90;
}

/** Açılış sırasında ekranda görünen kısa metin. */
export function openingLabel(day: string = dayKey()): string {
  const lines = ['kutu açılıyor…', 'bir saniye…', 'küçük bir sürpriz…', 'kapağı kaldırıyoruz…'];
  return lines[ceremonyHash(`${day}:label`) % lines.length];
}
