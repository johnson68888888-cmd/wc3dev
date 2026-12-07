// Synth instruments for the music: pads, plucks, basses, leads, bells and drums, each one scheduled note.
import type { DrumHit, LeadVoice, PadVoice } from './music-score.ts';

/** Where a note goes: the style's bus (dry + reverb send), the echo send, the shared noise buffer. */
export interface Rig {
  c: AudioContext;
  out: AudioNode;
  echo: AudioNode;
  noise: AudioBuffer;
}

const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Gain envelope: ramps up over `a` s to `peak`, holds until `a + hold`, then dies over `rel` s. */
function env(r: Rig, t: number, a: number, peak: number, hold: number, rel: number): GainNode {
  const g = r.c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.setValueAtTime(peak, t + a + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  return g;
}

function osc(r: Rig, type: OscillatorType, f: number, cents = 0): OscillatorNode {
  const o = r.c.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = cents;
  return o;
}

function lowpass(r: Rig, f: number, q = 0.7): BiquadFilterNode {
  const b = r.c.createBiquadFilter();
  b.type = 'lowpass';
  b.frequency.value = f;
  b.Q.value = q;
  return b;
}

/** Starts the sources at t, stops them at `end`, and sends them through `chain` into the gain `g`. */
function play(srcs: readonly AudioScheduledSourceNode[], chain: AudioNode, g: GainNode, t: number, end: number): void {
  for (const s of srcs) {
    s.connect(chain);
    s.start(t);
    s.stop(end);
  }
  if (chain !== g) chain.connect(g);
}

/** Slow vibrato on the given oscillators, fading in after `delay` s. */
function vibrato(r: Rig, oscs: readonly OscillatorNode[], t: number, end: number, cents: number, delay: number): void {
  const lfo = osc(r, 'sine', 5.2);
  const d = env(r, t, delay + 0.01, cents, end - t, 0.05);
  lfo.connect(d);
  for (const o of oscs) d.connect(o.detune);
  lfo.start(t);
  lfo.stop(end);
}

const PAD = {
  warm: { types: ['sawtooth', 'triangle'], cut: 1100, a: 1.4, rel: 1.8 },
  dark: { types: ['sawtooth', 'sawtooth'], cut: 520, a: 2.2, rel: 2.5 },
  strings: { types: ['sawtooth', 'sawtooth'], cut: 1800, a: 0.5, rel: 1.0 },
  tremolo: { types: ['sawtooth', 'sawtooth'], cut: 3200, a: 0.25, rel: 0.5 },
} as const satisfies Record<PadVoice, { types: readonly OscillatorType[]; cut: number; a: number; rel: number }>;

/** Sustained chord tone: detuned oscillators through a swelling low-pass. */
export function pad(r: Rig, v: PadVoice, t: number, midi: number, dur: number, gain: number): void {
  const p = PAD[v];
  const f = hz(midi);
  const oscs = p.types.map((ty, i) => osc(r, ty, f, i ? 7 : -7));
  const lp = lowpass(r, p.cut * 0.6);
  lp.frequency.setValueAtTime(p.cut * 0.6, t);
  lp.frequency.linearRampToValueAtTime(p.cut, t + dur * 0.5);
  lp.frequency.linearRampToValueAtTime(p.cut * 0.7, t + dur);
  if (v === 'strings') vibrato(r, oscs, t, t + dur + p.rel, 9, 0.4);
  const g = env(r, t, p.a, gain, Math.max(0, dur - p.a), p.rel);
  if (v === 'tremolo') tremble(r, g, t, t + dur + p.rel, gain);
  play(oscs, lp, g, t, t + dur + p.rel);
  g.connect(r.out);
}

/** Bowed tremolo: a fast wobble on the note's gain. */
function tremble(r: Rig, g: GainNode, t: number, end: number, depth: number): void {
  const lfo = osc(r, 'triangle', 13);
  const d = r.c.createGain();
  d.gain.value = depth * 0.8;
  lfo.connect(d).connect(g.gain);
  lfo.start(t);
  lfo.stop(end);
}

/** Riser over `dur` s: noise through a high-pass sweeping up plus a saw climbing an octave, both swelling. */
export function riser(r: Rig, t: number, midi: number, dur: number, gain: number): void {
  const n = r.c.createBufferSource();
  n.buffer = r.noise;
  n.loop = true;
  const hp = r.c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(300, t);
  hp.frequency.exponentialRampToValueAtTime(7000, t + dur);
  const s = osc(r, 'sawtooth', hz(midi));
  s.frequency.setValueAtTime(hz(midi), t);
  s.frequency.exponentialRampToValueAtTime(hz(midi + 12), t + dur);
  const g = r.c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  play([n], hp, g, t, t + dur + 0.06);
  play([s], lowpass(r, 1800), g, t, t + dur + 0.06);
  g.connect(r.out);
}

/** Plucked string / harp: triangle plus a quiet octave, fast decay, into the echo. */
export function pluck(r: Rig, t: number, midi: number, gain: number): void {
  const f = hz(midi);
  const lp = lowpass(r, 2600);
  const g = env(r, t, 0.004, gain, 0, 1.1);
  play([osc(r, 'triangle', f), osc(r, 'sine', f * 2, 3)], lp, g, t, t + 1.2);
  g.connect(r.out);
  g.connect(r.echo);
}

/** Bass: a round sine (+ quiet triangle) or, driven, a saw whose filter snaps shut. */
export function bass(r: Rig, t: number, midi: number, dur: number, gain: number, drive: boolean): void {
  const f = hz(midi);
  if (!drive) {
    const g = env(r, t, 0.03, gain, dur * 0.6, dur * 0.6);
    play([osc(r, 'sine', f), osc(r, 'triangle', f * 2)], g, g, t, t + dur * 1.3);
    g.connect(r.out);
    return;
  }
  const lp = lowpass(r, 1400, 5);
  lp.frequency.setValueAtTime(1400, t);
  lp.frequency.exponentialRampToValueAtTime(180, t + 0.18);
  const g = env(r, t, 0.006, gain, dur * 0.5, 0.12);
  play([osc(r, 'sawtooth', f), osc(r, 'square', f / 2)], lp, g, t, t + dur + 0.15);
  g.connect(r.out);
  // a clean sub an octave down gives the drive its weight
  const sg = env(r, t, 0.01, gain * 1.2, dur * 0.6, 0.15);
  play([osc(r, 'sine', f / 2)], sg, sg, t, t + dur + 0.2);
  sg.connect(r.out);
}

/** Short bowed note (spiccato strings): detuned saws, a fast envelope. */
export function staccato(r: Rig, t: number, midi: number, gain: number): void {
  const f = hz(midi);
  const g = env(r, t, 0.006, gain, 0.05, 0.09);
  play([osc(r, 'sawtooth', f, -8), osc(r, 'sawtooth', f, 8)], lowpass(r, 2800), g, t, t + 0.2);
  g.connect(r.out);
}

const LEAD = {
  flute: { type: 'sine', cut: 4000, a: 0.09, vib: 6, breath: 0.25 },
  cello: { type: 'sawtooth', cut: 900, a: 0.22, vib: 12, breath: 0 },
  brass: { type: 'sawtooth', cut: 2400, a: 0.05, vib: 8, breath: 0 },
} as const satisfies Record<LeadVoice, { type: OscillatorType; cut: number; a: number; vib: number; breath: number }>;

/** Melody note with delayed vibrato; the flute adds band-passed breath, the brass a filter swell. */
export function lead(r: Rig, v: LeadVoice, t: number, midi: number, dur: number, gain: number): void {
  const l = LEAD[v];
  const f = hz(midi);
  const oscs = [osc(r, l.type, f), osc(r, l.type, f, v === 'flute' ? 0 : 6)];
  const lp = lowpass(r, l.cut, v === 'brass' ? 2 : 0.7);
  if (v === 'brass') {
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.exponentialRampToValueAtTime(l.cut, t + 0.08);
    lp.frequency.exponentialRampToValueAtTime(l.cut * 0.5, t + dur);
  }
  const end = t + dur + 0.4;
  vibrato(r, oscs, t, end, l.vib, Math.min(0.3, dur * 0.4));
  const g = env(r, t, l.a, gain, Math.max(0, dur - l.a), 0.35);
  play(oscs, lp, g, t, end);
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
  bp.Q.value = 3;
  const g = env(r, t, 0.05, gain, dur * 0.3, dur * 0.5);
  play([n], bp, g, t, t + dur);
  g.connect(to);
}

/** Bell: inharmonic sine partials, the high ones dying first. */
export function bell(r: Rig, t: number, midi: number, gain: number): void {
  const f = hz(midi);
  for (const [ratio, amp, dec] of BELL) {
    const g = env(r, t, 0.003, gain * amp, 0, dec);
    play([osc(r, 'sine', f * ratio)], g, g, t, t + dec + 0.05);
    g.connect(r.out);
    g.connect(r.echo);
  }
}
const BELL = [
  [1, 1, 3.2],
  [2.76, 0.45, 1.6],
  [5.4, 0.25, 0.8],
  [8.93, 0.12, 0.4],
] as const;

/** Body pitch (start, end Hz), drop s, decay s, noise share, noise low-pass. */
const DRUM = {
  X: [90, 28, 0.3, 1.8, 0.9, 500],
  B: [120, 40, 0.14, 1.0, 0.7, 700],
  k: [90, 40, 0.07, 0.4, 0.35, 500],
  h: [62, 40, 0.1, 0.45, 0.1, 160],
  s: [190, 170, 0.05, 0.22, 1.2, 3200],
  t: [150, 90, 0.08, 0.35, 0.35, 900],
} as const satisfies Record<DrumHit, readonly [number, number, number, number, number, number]>;

/** Drum: a sine with a pitch drop plus a burst of low-passed noise. */
export function drum(r: Rig, hit: DrumHit, t: number, gain: number): void {
  const [f0, f1, drop, dec, share, cut] = DRUM[hit];
  const o = osc(r, 'sine', f0);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + drop);
  const g = env(r, t, 0.003, gain, 0, dec);
  play([o], g, g, t, t + dec + 0.05);
  g.connect(r.out);
  const n = r.c.createBufferSource();
  n.buffer = r.noise;
  const ng = env(r, t, 0.002, gain * share, 0, dec * 0.4);
  play([n], lowpass(r, cut), ng, t, t + dec * 0.5);
  ng.connect(r.out);
  if (hit === 'X') crash(r, t, gain * 0.35);
}

/** Crash cymbal: high-passed noise ringing out. */
function crash(r: Rig, t: number, gain: number): void {
  const n = r.c.createBufferSource();
  n.buffer = r.noise;
  n.loop = true;
  const hp = r.c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 4500;
  const g = env(r, t, 0.002, gain, 0, 2.2);
  play([n], hp, g, t, t + 2.3);
  g.connect(r.out);
}
