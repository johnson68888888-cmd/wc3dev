// Continuous world effects follow a moving source. Each live loop takes one slot in the ordinary effect budget.
import type { SfxBank } from './bank.ts';
import { MIN_SPOT_GAIN } from './sfx-data.ts';
import type { Spot } from './spatial.ts';
import type { Voices } from './voices.ts';

const SMOOTH = 0.016;
const TAIL = 0.065;
interface Playing {
  context: AudioContext;
  level: number;
  side: number;
  src: AudioBufferSourceNode;
  gain: GainNode;
  pan: StereoPannerNode;
}

export class Sustained {
  private readonly loops = new Map<string, Playing>();
  private readonly bank: SfxBank;
  private readonly voices: Voices;
  constructor(bank: SfxBank, voices: Voices) {
    this.bank = bank;
    this.voices = voices;
  }

  follow(c: AudioContext, bus: AudioNode, key: string, spot: Spot | null, age: number): void {
    if (!spot || spot.gain < MIN_SPOT_GAIN) {
      this.release(key);
      return;
    }
    let live = this.loops.get(key);
    if (!live) {
      if (!this.voices.fits(1, 1)) return;
      const buffer = this.bank.pickLoaded(key);
      if (!buffer) return;
      const src = c.createBufferSource();
      const gain = c.createGain();
      const pan = c.createStereoPanner();
      pan.pan.value = spot.pan;
      gain.gain.value = 0;
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain).connect(pan).connect(bus);
      this.voices.track(src);
      src.start(c.currentTime, Math.max(0, age) % buffer.duration);
      live = { context: c, src, gain, pan, level: 0, side: spot.pan };
      this.loops.set(key, live);
    }
    if (Math.abs(live.side - spot.pan) > 0.003) {
      live.pan.pan.setTargetAtTime(spot.pan, c.currentTime, SMOOTH);
      live.side = spot.pan;
    }
    if (Math.abs(live.level - spot.gain) > 0.002) {
      live.gain.gain.setTargetAtTime(spot.gain, c.currentTime, SMOOTH);
      live.level = spot.gain;
    }
  }

  private release(key: string, immediate = false): void {
    const live = this.loops.get(key);
    if (!live) return;
    this.loops.delete(key);
    const t = live.context.currentTime;
    const g = live.gain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(immediate ? 0 : g.value, t);
    if (!immediate) g.linearRampToValueAtTime(0, t + TAIL);
    live.src.stop(immediate ? t : t + TAIL);
  }

  clear(): void {
    for (const key of this.loops.keys()) this.release(key, true);
  }
}
