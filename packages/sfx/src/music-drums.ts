// Music percussion and impacts: taiko/war drums with beater snap, snare rattle, metallic cymbals, risers and braam.
import type { DrumHit } from './music-score.ts';
import { env, filter, hz, lowpass, noiseSrc, osc, play, type Rig } from './synth.ts';

/** Body pitch (start, end Hz), drop s, decay s, noise share, noise filter Hz, metal share. */
const DRUM = {
  X: [96, 28, 0.28, 1.85, 0.95, 580, 0.32],
  B: [125, 38, 0.14, 1.05, 0.72, 760, 0.2],
  k: [96, 38, 0.065, 0.42, 0.38, 560, 0],
  h: [64, 38, 0.1, 0.46, 0.12, 180, 0],
  s: [195, 165, 0.045, 0.24, 1.25, 2900, 0.12],
  t: [155, 86, 0.08, 0.36, 0.38, 960, 0],
  x: [0, 0, 0, 0.036, 0.26, 0, 0],
} as const satisfies Record<DrumHit, readonly [number, number, number, number, number, number, number]>;

/** How deep each hit ducks the tonal voices (side-chain pumping), 0 = none. */
export const DUCK: Readonly<Record<DrumHit, number>> = { X: 0.75, B: 0.5, k: 0.3, h: 0.2, s: 0, t: 0, x: 0 };

/** Drum: resonant skin pitch-drop, snare wire rattle or beater thump noise, plus metallic clang on epic hits. */
export function drum(r: Rig, hit: DrumHit, t: number, gain: number): void {
  const [f0, f1, drop, dec, share, cut, metal] = DRUM[hit];
  if (hit === 'x') {
    hat(r, t, dec, gain * share);
    return;
  }
  const o = osc(r, 'sine', f0);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + drop);
  const g = env(r, t, 0.0025, gain, 0, dec);
  play([o], g, g, t, t + dec + 0.05);
  g.connect(r.hit);
  const ng = env(r, t, 0.0015, gain * share, 0, hit === 's' ? dec * 0.65 : dec * 0.38);
  const nf = hit === 's' ? filter(r, 'bandpass', cut, 1.4) : lowpass(r, cut);
  play([noiseSrc(r)], nf, ng, t, t + dec * 0.75);
  ng.connect(r.hit);
  if (metal) clank(r, t, gain * metal);
  if (hit === 'X') crash(r, t, gain * 0.36);
}

function hat(r: Rig, t: number, dec: number, gain: number): void {
  const g = env(r, t, 0.001, gain, 0, dec);
  play([noiseSrc(r)], filter(r, 'highpass', 7800), g, t, t + dec + 0.02);
  g.connect(r.hit);
}

/** Dual-mode metallic anvil / brake-drum clang layered on big battle hits. */
function clank(r: Rig, t: number, gain: number): void {
  const g1 = env(r, t, 0.001, gain, 0, 0.14);
  play([noiseSrc(r)], filter(r, 'bandpass', 2480, 9), g1, t, t + 0.17);
  g1.connect(r.hit);
  const g2 = env(r, t, 0.001, gain * 0.65, 0, 0.1);
  play([noiseSrc(r)], filter(r, 'bandpass', 3920, 11), g2, t, t + 0.13);
  g2.connect(r.hit);
}

/** Crash cymbal: shimmering high-passed noise + resonant upper-bronze sheen. */
function crash(r: Rig, t: number, gain: number): void {
  const g = env(r, t, 0.002, gain, 0, 2.3);
  play([noiseSrc(r, true)], filter(r, 'highpass', 4600), g, t, t + 2.4);
  g.connect(r.hit);
  const g2 = env(r, t, 0.003, gain * 0.45, 0, 1.5);
  play([noiseSrc(r, true)], filter(r, 'bandpass', 6900, 2.2), g2, t, t + 1.6);
  g2.connect(r.hit);
}

/** Riser over `dur` s: noise through a high-pass sweeping up plus a saw climbing an octave, both swelling. */
export function riser(r: Rig, t: number, midi: number, dur: number, gain: number): void {
  const hp = filter(r, 'highpass', 300);
  hp.frequency.setValueAtTime(300, t);
  hp.frequency.exponentialRampToValueAtTime(7000, t + dur);
  const s = osc(r, 'sawtooth', hz(midi));
  s.frequency.setValueAtTime(hz(midi), t);
  s.frequency.exponentialRampToValueAtTime(hz(midi + 12), t + dur);
  const g = r.c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  play([noiseSrc(r, true)], hp, g, t, t + dur + 0.06);
  play([s], lowpass(r, 1800), g, t, t + dur + 0.06);
  g.connect(r.hit);
}

/** Braam: detuned saws in three octaves through a hard tanh, a low-pass that blares open then closes, sagging pitch. */
export function braam(r: Rig, t: number, midi: number, dur: number, gain: number): void {
  const ws = r.c.createWaveShaper();
  ws.curve = BRAAM_CURVE;
  const lp = lowpass(r, 160, 1.5);
  lp.frequency.setValueAtTime(160, t);
  lp.frequency.exponentialRampToValueAtTime(2400, t + 0.35);
  lp.frequency.exponentialRampToValueAtTime(420, t + dur);
  const g = env(r, t, 0.05, gain, dur * 0.4, dur * 0.6);
  const end = t + dur + 0.1;
  for (const oct of [-12, 0, 12])
    for (const cents of [-12, 12]) {
      const o = osc(r, 'sawtooth', hz(midi + oct), cents);
      o.frequency.setValueAtTime(hz(midi + oct), t);
      o.frequency.exponentialRampToValueAtTime(hz(midi + oct) * 0.95, end);
      o.connect(ws);
      o.start(t);
      o.stop(end);
    }
  ws.connect(lp).connect(g).connect(r.hit);
}
const BRAAM_CURVE = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 512 - 1) * 4));
