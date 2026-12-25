// Convolution reverb with early reflections and darkening stereo tail from a synthetic impulse (no audio files).
import { rng } from '@wc3dev/core';
import { chance } from './chance.ts';

import { MASTER, NOISE_SEC } from './sfx-data.ts';

/** Audio mastering chain & buses shared across SFX, ambience, weather and music. */
export interface MixerRig {
  master: GainNode;
  bus: Record<'fx' | 'ambient' | 'music', GainNode>;
  fxWet: GainNode;
  musicDuck: GainNode;
  noise: AudioBuffer;
}

/**
 * Builds master gain, 30 Hz HPF, dynamics compressor, buses, FX courtyard reverb send, music ducker and noise buffer.
 */
export function buildMixerRig(
  c: AudioContext,
  volume: Record<'master' | 'fx' | 'ambient' | 'music', number>,
): MixerRig {
  const master = c.createGain();
  master.gain.value = MASTER * volume.master;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 8;
  comp.ratio.value = 3;
  comp.attack.value = 0.008;
  comp.release.value = 0.14;
  const bus = {} as Record<'fx' | 'ambient' | 'music', GainNode>;
  for (const k of ['fx', 'ambient', 'music'] as const) {
    const g = c.createGain();
    g.gain.value = volume[k];
    g.connect(master);
    bus[k] = g;
  }
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 30;
  master.connect(hp).connect(comp).connect(c.destination);
  const fxWet = c.createGain();
  fxWet.gain.value = 0.1;
  bus.fx
    .connect(reverb(c, 0.85, 0.65, 0x4a2f))
    .connect(fxWet)
    .connect(master);
  const musicDuck = c.createGain();
  musicDuck.gain.value = 1;
  musicDuck.connect(bus.music);
  const noise = c.createBuffer(1, c.sampleRate * NOISE_SEC, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = chance() * 2 - 1;
  return { master, bus, fxWet, musicDuck, noise };
}

/** Discrete early reflection taps: [delay ms, L gain, R gain], modelling stone courtyard and terrain bounce. */
const EARLY: readonly (readonly [number, number, number])[] = [
  [11, 0.55, -0.32],
  [17, -0.38, 0.52],
  [24, 0.44, 0.28],
  [33, -0.26, -0.45],
  [44, 0.34, -0.29],
  [57, -0.28, 0.31],
  [71, 0.22, 0.19],
  [88, -0.18, -0.21],
];

/** Convolution reverb whose stereo impulse has pre-delay, early reflections and a darkening diffuse tail. */
export function reverb(c: AudioContext, sec: number, earlyLevel = 0.55, seed = 0x7e3b): ConvolverNode {
  const rate = c.sampleRate;
  const n = Math.max(64, Math.round(rate * sec));
  const ir = c.createBuffer(2, n, rate);
  const rnd = rng(seed);
  const pre = Math.round(rate * 0.01);
  const l = ir.getChannelData(0);
  const r = ir.getChannelData(1);
  for (const [ms, gl, gr] of EARLY) {
    const i = Math.round((ms / 1000) * rate);
    if (i < n) {
      l[i] += gl * earlyLevel;
      r[i] += gr * earlyLevel;
    }
  }
  const chs = [l, r] as const;
  for (const d of chs) {
    let lp = 0;
    for (let i = pre; i < n; i++) {
      const k = (i - pre) / Math.max(1, n - pre);
      const swell = Math.min(1, (i - pre) / Math.max(1, rate * 0.04));
      lp += (rnd() * 2 - 1 - lp) * (0.85 - 0.72 * k);
      d[i] += lp * swell * (1 - k) ** 2.3 * 0.45;
    }
  }
  const v = c.createConvolver();
  v.buffer = ir;
  return v;
}
