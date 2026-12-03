import { haptic } from './native';

let ctx: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  return ctx;
}

function tone(freq: number, duration = 0.18, type: OscillatorType = 'sine', gain = 0.05, delay = 0) {
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.value = 0;
  osc.connect(g).connect(ac.destination);
  const t = ac.currentTime + delay;
  g.gain.linearRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

export const sounds = {
  open(enabled: boolean) {
    if (!enabled) return;
    tone(392, 0.22, 'sine', 0.04);
    tone(523.25, 0.3, 'sine', 0.045, 0.1);
    tone(659.25, 0.45, 'sine', 0.04, 0.2);
  },
  complete(enabled: boolean) {
    if (!enabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.24, 'triangle', 0.035, i * 0.07));
  },
  sparkle(enabled: boolean) {
    if (!enabled) return;
    tone(880, 0.12, 'sine', 0.025);
    tone(1318.5, 0.18, 'sine', 0.02, 0.08);
  },
  soft(enabled: boolean) {
    if (!enabled) return;
    tone(220, 0.35, 'sine', 0.03);
    tone(174.61, 0.4, 'sine', 0.025, 0.12);
  },
};

export function vibrate(enabled: boolean, pattern: number | number[] = 12) {
  if (!enabled) return;
  const heavy = Array.isArray(pattern) ? pattern.length > 2 : false;
  haptic(heavy ? 'success' : 'light');
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* yoksay */
  }
}
