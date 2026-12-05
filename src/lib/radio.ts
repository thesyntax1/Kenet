import type { RadioKind } from '../data/radio';

type AudioContextCtor = typeof AudioContext;

function getAudioContext(): AudioContext | null {
  const Ctor: AudioContextCtor | undefined =
    typeof window === 'undefined'
      ? undefined
      : window.AudioContext ??
        (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function makeNoise(ctx: AudioContext, color: 'white' | 'brown'): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 4));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    if (color === 'white') {
      data[i] = white * 0.45;
    } else {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 2.8;
    }
  }
  return buffer;
}

/**
 * Küçük, bağımlılıksız ortam sesi motoru. Ses dosyası yok; her şey Web Audio ile
 * cihazda üretiliyor. Kullanıcı durdurunca bağlam kapanır, arka planda çalmaz.
 */
export class RadioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sources: AudioScheduledSourceNode[] = [];
  private nodes: AudioNode[] = [];
  private volume = 0.55;

  async start(kind: RadioKind, volume = this.volume): Promise<void> {
    this.stop();
    const ctx = getAudioContext();
    if (!ctx) throw new Error('Bu cihaz ortam sesini desteklemiyor.');
    this.ctx = ctx;
    this.volume = volume;
    if (ctx.state === 'suspended') await ctx.resume();

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.connect(ctx.destination);
    this.master = master;

    const noise = ctx.createBufferSource();
    noise.buffer = makeNoise(ctx, kind === 'rain' ? 'white' : 'brown');
    noise.loop = true;
    this.sources.push(noise);

    if (kind === 'rain') {
      const high = ctx.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 320;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 2600;
      noise.connect(high).connect(low).connect(master);
      this.nodes.push(high, low);
    } else if (kind === 'wind') {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 430;
      band.Q.value = 0.7;
      noise.connect(band).connect(master);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.06;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 220;
      lfo.connect(lfoGain).connect(band.frequency);
      lfo.start();
      this.sources.push(lfo);
      this.nodes.push(band, lfoGain);
    } else if (kind === 'fire') {
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 760;
      const bed = ctx.createGain();
      bed.gain.value = 0.55;
      noise.connect(low).connect(bed).connect(master);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.18;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.18;
      lfo.connect(lfoGain).connect(bed.gain);
      lfo.start();
      this.sources.push(lfo);
      this.nodes.push(low, bed, lfoGain);
    } else {
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 480;
      const bed = ctx.createGain();
      bed.gain.value = 0.4;
      noise.connect(low).connect(bed).connect(master);
      const drone = ctx.createOscillator();
      drone.type = 'sine';
      drone.frequency.value = 110;
      const droneGain = ctx.createGain();
      droneGain.gain.value = 0.07;
      drone.connect(droneGain).connect(master);
      drone.start();
      const fifth = ctx.createOscillator();
      fifth.type = 'sine';
      fifth.frequency.value = 164.8;
      const fifthGain = ctx.createGain();
      fifthGain.gain.value = 0.035;
      fifth.connect(fifthGain).connect(master);
      fifth.start();
      this.sources.push(drone, fifth);
      this.nodes.push(low, bed, droneGain, fifthGain);
    }

    noise.start();
    master.gain.exponentialRampToValueAtTime(Math.max(0.0001, this.volume), ctx.currentTime + 0.7);
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master && this.ctx) {
      this.master.gain.cancelScheduledValues(this.ctx.currentTime);
      this.master.gain.setTargetAtTime(Math.max(0.0001, this.volume), this.ctx.currentTime, 0.08);
    }
  }

  stop(): void {
    const ctx = this.ctx;
    const master = this.master;
    this.ctx = null;
    this.master = null;
    if (!ctx || !master) return;
    try {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
    } catch {
      // Bağlam zaten kapanmış olabilir.
    }
    const sources = this.sources;
    const nodes = this.nodes;
    this.sources = [];
    this.nodes = [];
    window.setTimeout(() => {
      for (const source of sources) {
        try {
          source.stop();
          source.disconnect();
        } catch {
          // yoksay
        }
      }
      for (const node of nodes) {
        try {
          node.disconnect();
        } catch {
          // yoksay
        }
      }
      void ctx.close().catch(() => undefined);
    }, 220);
  }
}

export function isRadioSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext);
}
