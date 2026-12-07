// Music percussion and impacts: drums with a metal layer, hats, crash, riser and the distorted low-brass braam.
import type { DrumHit } from './music-score.ts';
import { env, filter, hz, lowpass, noiseSrc, osc, play, type Rig } from './synth.ts';

/** Body pitch (start, end Hz), drop s, decay s, noise share, noise low-pass, metal share. */
const DRUM = {
  X: [90, 28, 0.3, 1.8, 0.9, 500, 0.3],
  B: [120, 40, 0.14, 1.0, 0.7, 700, 0.18],
  k: [90, 40, 0.07, 0.4, 0.35, 500, 0],
  h: [62, 40, 0.1, 0.45, 0.1, 160, 0],
  s: [190, 170, 0.05, 0.22, 1.2, 3200, 0.1],
  t: [150, 90, 0.08, 0.35, 0.35, 900, 0],
  x: [0, 0, 0, 0.035, 0.25, 0, 0],
} as const satisfies Record<DrumHit, readonly [number, number, number, number, number, number, number]>;

/** How deep each hit ducks the tonal voices (side-chain pumping), 0 = none. */
export const DUCK: Readonly<Record<DrumHit, number>> = { X: 0.75, B: 0.5, k: 0.3, h: 0.2, s: 0, t: 0, x: 0 };

/** Drum: a sine with a pitch drop, a burst of low-passed noise, and for big hits a clank of band-passed metal. */
export function drum(r: Rig, hit: DrumHit, t: number, gain: number): void {
  const [f0, f1, drop, dec, share, cut, metal] = DRUM[hit];
  if (hit === 'x') {
    hat(r, t, dec, gain * share);
    return;
  }
  const o = osc(r, 'sine', f0);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + drop);
  const g = env(r, t, 0.003, gain, 0, dec);
  play([o], g, g, t, t + dec + 0.05);
  g.connect(r.hit);
  const ng = env(r, t, 0.002, gain * share, 0, dec * 0.4);
  play([noiseSrc(r)], lowpass(r, cut), ng, t, t + dec * 0.5);
  ng.connect(r.hit);
  if (metal) clank(r, t, gain * metal);
  if (hit === 'X') crash(r, t, gain * 0.35);
}

function hat(r: Rig, t: number, dec: number, gain: number): void {
  const g = env(r, t, 0.001, gain, 0, dec);
  play([noiseSrc(r)], filter(r, 'highpass', 7500), g, t, t + dec + 0.02);
  g.connect(r.hit);
}

/** Metal layer on top of an impact (anvil / brake drum). */
function clank(r: Rig, t: number, gain: number): void {
  const g = env(r, t, 0.001, gain, 0, 0.12);
  play([noiseSrc(r)], filter(r, 'bandpass', 2600, 9), g, t, t + 0.15);
  g.connect(r.hit);
}

/** Crash cymbal: high-passed noise ringing out. */
function crash(r: Rig, t: number, gain: number): void {
  const g = env(r, t, 0.002, gain, 0, 2.2);
  play([noiseSrc(r, true)], filter(r, 'highpass', 4500), g, t, t + 2.3);
  g.connect(r.hit);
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
  const lp = lowpass(r, 150, 1.5);
  lp.frequency.setValueAtTime(150, t);
  lp.frequency.exponentialRampToValueAtTime(2400, t + 0.35);
  lp.frequency.exponentialRampToValueAtTime(450, t + dur);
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
