// Acoustic-modeled synth instruments for procedural music: ensemble strings, harp, cello, wooden flute, brass, bells.
import type { LeadVoice, PadVoice } from './music-score.ts';
import { env, hz, lowpass, osc, play, type Rig } from './synth.ts';

/** Soft harmonic warmth curve for orchestral brass and bowed cello. */
const WARM_CURVE = Float32Array.from({ length: 512 }, (_, i) => Math.tanh((i / 256 - 1) * 1.8));

/** Slow vibrato on the given oscillators, fading in after `delay` s. */
function vibrato(r: Rig, oscs: readonly OscillatorNode[], t: number, end: number, cents: number, delay: number): void {
  const lfo = osc(r, 'sine', 5.3);
  const d = env(r, t, delay + 0.01, cents, Math.max(0, end - t - delay - 0.06), 0.05);
  lfo.connect(d);
  for (const o of oscs) d.connect(o.detune);
  lfo.start(t);
  lfo.stop(end);
}

const PAD = {
  warm: { types: ['triangle', 'sawtooth', 'triangle'], cents: [-7, 5, 0], cut: 1150, a: 1.4, rel: 1.9 },
  dark: { types: ['sawtooth', 'sawtooth', 'triangle'], cents: [-9, 9, 0], cut: 540, a: 2.2, rel: 2.5 },
  strings: { types: ['sawtooth', 'sawtooth', 'sawtooth'], cents: [-9, 0, 9], cut: 1950, a: 0.48, rel: 1.1 },
  tremolo: { types: ['sawtooth', 'sawtooth'], cents: [-8, 8], cut: 3000, a: 0.22, rel: 0.5 },
} as const satisfies Record<
  PadVoice,
  { types: readonly OscillatorType[]; cents: readonly number[]; cut: number; a: number; rel: number }
>;

/** Sustained chord tone: detuned ensemble oscillators through a swelling low-pass. */
export function pad(r: Rig, v: PadVoice, t: number, midi: number, dur: number, gain: number): void {
  const p = PAD[v];
  const f = hz(midi);
  const oscs = p.types.map((ty, i) => osc(r, ty, f, p.cents[i]));
  const lp = lowpass(r, p.cut * 0.55);
  lp.frequency.setValueAtTime(p.cut * 0.55, t);
  lp.frequency.linearRampToValueAtTime(p.cut, t + dur * 0.48);
  lp.frequency.linearRampToValueAtTime(p.cut * 0.68, t + dur);
  if (v === 'strings') vibrato(r, oscs, t, t + dur + p.rel, 9, 0.38);
  const g = env(r, t, p.a, gain * (2 / oscs.length), Math.max(0, dur - p.a), p.rel);
  if (v === 'tremolo') tremble(r, g, t, t + dur + p.rel, gain);
  play(oscs, lp, g, t, t + dur + p.rel);
  g.connect(r.out);
}

/** Bowed tremolo: a fast wobble on the note's gain. */
function tremble(r: Rig, g: GainNode, t: number, end: number, depth: number): void {
  const lfo = osc(r, 'triangle', 13);
  const d = r.c.createGain();
  d.gain.value = depth * 0.78;
  lfo.connect(d).connect(g.gain);
  lfo.start(t);
  lfo.stop(end);
}

/** Medieval harp / lute pluck: snapping low-pass over sawtooth transient + warm triangle body into echo. */
export function pluck(r: Rig, t: number, midi: number, gain: number): void {
  const f = hz(midi);
  const lp = lowpass(r, 3400, 1.1);
  lp.frequency.setValueAtTime(3400, t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(480, f * 2.1), t + 0.24);
  const g = env(r, t, 0.003, gain, 0, 1.15);
  play([osc(r, 'triangle', f), osc(r, 'sawtooth', f, 2), osc(r, 'sine', f * 2, -2)], lp, g, t, t + 1.25);
  g.connect(r.out);
  g.connect(r.echo);
}

/** Bass: warm double-bass pluck or driven cinematic saw/sub synth with snappy filter decay. */
export function bass(r: Rig, t: number, midi: number, dur: number, gain: number, drive: boolean): void {
  const f = hz(midi);
  if (!drive) {
    const lp = lowpass(r, 560, 0.9);
    lp.frequency.setValueAtTime(560, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + Math.min(0.4, dur));
    const g = env(r, t, 0.025, gain, dur * 0.55, dur * 0.6);
    play([osc(r, 'sine', f), osc(r, 'triangle', f * 2)], lp, g, t, t + dur * 1.25);
    g.connect(r.out);
    return;
  }
  const lp = lowpass(r, 1500, 4.5);
  lp.frequency.setValueAtTime(1500, t);
  lp.frequency.exponentialRampToValueAtTime(175, t + 0.18);
  const g = env(r, t, 0.005, gain, dur * 0.5, 0.12);
  play([osc(r, 'sawtooth', f), osc(r, 'square', f / 2)], lp, g, t, t + dur + 0.15);
  g.connect(r.out);
  const sg = env(r, t, 0.008, gain * 1.25, dur * 0.6, 0.15);
  play([osc(r, 'sine', f / 2)], sg, sg, t, t + dur + 0.2);
  sg.connect(r.out);
}

/** Short bowed note (spiccato strings): detuned saws with crisp bow-bite filter snap. */
export function staccato(r: Rig, t: number, midi: number, gain: number): void {
  const f = hz(midi);
  const lp = lowpass(r, 3200, 1.0);
  lp.frequency.setValueAtTime(3200, t);
  lp.frequency.exponentialRampToValueAtTime(1450, t + 0.12);
  const g = env(r, t, 0.005, gain, 0.05, 0.095);
  play([osc(r, 'sawtooth', f, -8), osc(r, 'sawtooth', f, 8)], lp, g, t, t + 0.2);
  g.connect(r.out);
}

const LEAD = {
  flute: { types: ['sine', 'triangle'], cents: [0, 2], cut: 3600, a: 0.075, vib: 6, breath: 0.28 },
  cello: { types: ['sawtooth', 'triangle'], cents: [-5, 4], cut: 980, a: 0.18, vib: 11, breath: 0 },
  brass: { types: ['sawtooth', 'sawtooth'], cents: [-7, 7], cut: 2600, a: 0.045, vib: 7, breath: 0 },
} as const satisfies Record<
  LeadVoice,
  { types: readonly OscillatorType[]; cents: readonly number[]; cut: number; a: number; vib: number; breath: number }
>;

/** Melody voice: airy wooden flute with chiff breath, resonant bowed cello, or warm flaring orchestral brass. */
export function lead(r: Rig, v: LeadVoice, t: number, midi: number, dur: number, gain: number): void {
  const l = LEAD[v];
  const f = hz(midi);
  const oscs = l.types.map((ty, i) => osc(r, ty, f, l.cents[i]));
  const lp = lowpass(r, l.cut, v === 'brass' ? 1.8 : 0.8);
  if (v === 'brass') {
    lp.frequency.setValueAtTime(420, t);
    lp.frequency.exponentialRampToValueAtTime(l.cut, t + 0.075);
    lp.frequency.exponentialRampToValueAtTime(l.cut * 0.45, t + dur);
  }
  const end = t + dur + 0.4;
  vibrato(r, oscs, t, end, l.vib, Math.min(0.28, dur * 0.38));
  const g = env(r, t, l.a, gain, Math.max(0, dur - l.a), 0.35);
  if (v === 'brass') {
    const ws = r.c.createWaveShaper();
    ws.curve = WARM_CURVE;
    play(oscs, ws, lp, t, end);
    lp.connect(g);
  } else {
    play(oscs, lp, g, t, end);
  }
  if (l.breath) breath(r, t, f, dur, gain * l.breath, g);
  g.connect(r.out);
  g.connect(r.echo);
}

function breath(r: Rig, t: number, f: number, dur: number, gain: number, to: AudioNode): void {
  const n = r.c.createBufferSource();
  n.buffer = r.noise;
  n.loop = true;
  const bp = r.c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = f * 2;
  bp.Q.value = 3.2;
  // quick flute chiff transient + airy body
  const g = env(r, t, 0.015, gain, dur * 0.22, dur * 0.55);
  play([n], bp, g, t, t + dur);
  g.connect(to);
}

/** Cathedral bronze bell: authentic minor-third tierce partial series. */
export function bell(r: Rig, t: number, midi: number, gain: number): void {
  const f = hz(midi);
  for (const [ratio, amp, dec] of BELL) {
    const g = env(r, t, 0.0025, gain * amp, 0, dec);
    play([osc(r, 'sine', f * ratio)], g, g, t, t + dec + 0.05);
    g.connect(r.out);
    g.connect(r.echo);
  }
}

const BELL = [
  [0.5, 0.45, 3.6],
  [1.0, 0.9, 3.0],
  [1.183, 0.55, 2.2],
  [1.506, 0.32, 1.5],
  [2.0, 0.4, 1.2],
  [2.756, 0.16, 0.65],
] as const;
