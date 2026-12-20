// Stereo fire crackle bed: seamless roaring hearth flame body + resinous wood-ember pops, following fire level.
import { rng } from '@wc3dev/core';
import { fillBrown, fillPink, polish } from './dsp.ts';
import { FIRE_BED } from './sfx-data.ts';

/** Seamless stereo fire loop: flickering flame body plus sharp resinous wood pops wrapped across loop boundary. */
function popBuffer(c: AudioContext): AudioBuffer {
  const rate = c.sampleRate;
  const len = Math.max(64, Math.round(rate * FIRE_BED.loop));
  const buf = c.createBuffer(2, len, rate);
  const fade = Math.min(Math.floor(len / 4), Math.round(rate * 0.18));
  const popN = Math.round(FIRE_BED.pops * FIRE_BED.loop);
  const popLen = Math.max(8, Math.round(rate * FIRE_BED.dec * 4.5));
  for (let ch = 0; ch < 2; ch++) {
    const rnd = rng(ch ? 0x5f2d : 0x8e13);
    const pink = new Float32Array(len + fade);
    const brown = new Float32Array(len + fade);
    fillPink(pink, rnd);
    fillBrown(brown, rnd, 0.988);
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const t = i / rate;
      const flicker = 0.72 + 0.28 * Math.sin(Math.PI * 2 * (3.1 + ch * 0.4) * t);
      let base = (brown[i] * 0.5 + pink[i] * 0.35) * flicker;
      if (i < fade) {
        const u = i / fade;
        base = base * u + (brown[len + i] * 0.5 + pink[len + i] * 0.35) * flicker * (1 - u);
      }
      d[i] = base;
    }
    for (let k = 0; k < popN; k++) {
      const at = Math.floor(rnd() * len);
      const amp = 0.45 + rnd() * 0.75;
      const dec = rate * FIRE_BED.dec * (0.45 + rnd() * 0.9);
      for (let i = 0; i < popLen; i++) {
        d[(at + i) % len] += (rnd() * 2 - 1) * amp * Math.exp(-i / dec);
      }
    }
    polish(d, rate, 1.15, 0.9);
  }
  return buf;
}

interface Running {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

export class FireBed {
  private run: Running | null = null;
  private level = 0;
  private buf: AudioBuffer | null = null;
  private c: AudioContext | null = null;
  private dest: AudioNode | null = null;

  /** Binds the bed to the audio context (created at the first sound-on); applies the level set so far. */
  attach(c: AudioContext, dest: AudioNode): void {
    this.c = c;
    this.dest = dest;
    const level = this.level;
    this.level = 0;
    this.set(level);
  }

  /** Glides the bed to `level` (0..1), starting it when it first rises above 0 and stopping it once it reaches 0;
   *  changes smaller than FIRE_BED.step are skipped (called per frame); kept until attached. */
  set(level: number): void {
    const to = level <= 0 ? 0 : Math.min(1, level);
    if (to === this.level || (to !== 0 && Math.abs(to - this.level) < FIRE_BED.step)) return;
    this.level = to;
    const c = this.c;
    if (!c) return;
    const t = c.currentTime;
    if (to === 0) {
      if (!this.run) return;
      const { src, gain } = this.run;
      this.run = null;
      this.ramp(gain, 0, t);
      src.stop(t + FIRE_BED.fade + 0.1);
      return;
    }
    this.run ??= this.start(c);
    this.ramp(this.run.gain, to * FIRE_BED.gain, t);
  }

  private ramp(g: GainNode, to: number, t: number): void {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(to, t + FIRE_BED.fade);
  }

  private start(c: AudioContext): Running {
    const src = c.createBufferSource();
    this.buf ??= popBuffer(c);
    src.buffer = this.buf;
    src.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = FIRE_BED.freq;
    filter.Q.value = FIRE_BED.q;
    const gain = c.createGain();
    gain.gain.value = 0;
    src
      .connect(filter)
      .connect(gain)
      .connect(this.dest as AudioNode);
    src.start();
    return { src, gain };
  }
}
