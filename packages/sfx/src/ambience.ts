// Day / night ambience over the wind bed: birdsong by day; crickets and a distant owl at night.
import { rng } from '@wc3dev/core';
import { reverb } from './rig.ts';

/** Ambience a game picks; `none` leaves only the wind. */
export type AmbienceKind = 'none' | 'day' | 'night';
type Live = Exclude<AmbienceKind, 'none'>;

/** Each call schedules one sound at t into `out` and returns seconds until its next one. */
type Caller = (a: Ambience, t: number) => number;

const AHEAD = 0.4;
const FADE = 3;

export class Ambience {
  kind: AmbienceKind = 'none';
  readonly c: AudioContext;
  readonly rnd = rng(0xa3b1);
  private readonly bus: Record<Live, GainNode>;
  /** next time of each caller (birds, crickets, owl) */
  private readonly due = new Map<Caller, number>();

  constructor(c: AudioContext, out: AudioNode) {
    this.c = c;
    const room = reverb(c, 1.6);
    const wet = c.createGain();
    wet.gain.value = 0.5;
    room.connect(wet).connect(out);
    const bus = (): GainNode => {
      const g = c.createGain();
      g.gain.value = 0.0001;
      g.connect(out);
      g.connect(room);
      return g;
    };
    this.bus = { day: bus(), night: bus() };
  }

  set(k: AmbienceKind): void {
    if (k === this.kind) return;
    const t = this.c.currentTime;
    for (const live of ['day', 'night'] as const) {
      const g = this.bus[live].gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(Math.max(0.0001, g.value), t);
      g.exponentialRampToValueAtTime(live === k ? 1 : 0.0001, t + FADE);
    }
    this.kind = k;
    this.due.clear();
    if (k !== 'none') for (const f of CALLERS[k]) this.due.set(f, t + this.rnd() * 2);
  }

  /** Call often (≥ 4 Hz): schedules every call due within AHEAD seconds. */
  tick(): void {
    const now = this.c.currentTime;
    for (const [f, at] of this.due) {
      let t = Math.max(at, now);
      while (t < now + AHEAD) t += f(this, t);
      this.due.set(f, t);
    }
  }

  /** Gain envelope into the current bus through a stereo pan; returns the envelope's input. */
  voice(t: number, peak: number, a: number, dec: number, pan: number): GainNode {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    const p = this.c.createStereoPanner();
    p.pan.value = pan;
    g.connect(p).connect(this.bus[this.kind === 'night' ? 'night' : 'day']);
    return g;
  }

  /** Sine from `f0` gliding to `f1` over `dur` s through `g`. */
  sweep(g: GainNode, t: number, f0: number, f1: number, dur: number): void {
    const o = this.c.createOscillator();
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}

/** A bird: a few rising-falling chirps somewhere left or right. */
const bird: Caller = (a, t) => {
  const r = a.rnd;
  const base = 2400 + r() * 1800;
  const pan = r() * 1.6 - 0.8;
  const n = 2 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const at = t + i * (0.09 + r() * 0.05);
    const f = base * (1 + (r() - 0.5) * 0.15);
    const g = a.voice(at, 0.07 + r() * 0.04, 0.006, 0.07, pan);
    a.sweep(g, at, f, f * (1.25 + r() * 0.3), 0.07);
  }
  return 1.5 + r() * 4;
};

/** Crickets: a three-pulse chirp; a cricket pauses now and then. */
const cricket =
  (pitch: number, pan: number): Caller =>
  (a, t) => {
    const r = a.rnd;
    for (let i = 0; i < 3; i++) {
      const at = t + i * 0.032;
      a.sweep(a.voice(at, 0.022, 0.004, 0.018, pan), at, pitch, pitch * 0.98, 0.024);
    }
    return r() < 0.06 ? 2 + r() * 4 : 0.55 + r() * 0.2;
  };

/** An owl far off: hoo … hoo-hoo. */
const owl: Caller = (a, t) => {
  const r = a.rnd;
  const pan = r() * 1.2 - 0.6;
  for (const [dt, len] of OWL) {
    const g = a.voice(t + dt, 0.08, 0.06, len, pan);
    a.sweep(g, t + dt, 390, 345, len + 0.06);
  }
  return 16 + r() * 22;
};
const OWL = [
  [0, 0.45],
  [0.8, 0.22],
  [1.1, 0.4],
] as const;

const CALLERS: Record<Live, readonly Caller[]> = {
  day: [bird, (a, t) => bird(a, t) + 2],
  night: [cricket(4400, -0.5), cricket(4750, 0.35), cricket(5100, 0.7), owl],
};
