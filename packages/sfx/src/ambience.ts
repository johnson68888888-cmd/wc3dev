// Day / night outdoor ambience: FM woodland birdsong by day; harmonic crickets and breathy forest owl at night.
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
  private readonly due = new Map<Caller, number>();

  constructor(c: AudioContext, out: AudioNode) {
    this.c = c;
    const room = reverb(c, 1.8, 0.45, 0x9b2d);
    const wet = c.createGain();
    wet.gain.value = 0.55;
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

  /** Sine (or triangle) gliding `f0 -> f1` over `dur` s, optionally FM-trilled by `modHz` / `modDepth`. */
  sweep(
    g: GainNode,
    t: number,
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType = 'sine',
    modHz = 0,
    modDepth = 0,
  ): void {
    const o = this.c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (modHz > 0 && modDepth > 0) {
      const m = this.c.createOscillator();
      m.frequency.value = modHz;
      const mg = this.c.createGain();
      mg.gain.value = modDepth;
      m.connect(mg).connect(o.frequency);
      m.start(t);
      m.stop(t + dur + 0.02);
    }
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
}

/** Woodland songbird: FM syrinx warble or two-note flute call across stereo panorama. */
const bird: Caller = (a, t) => {
  const r = a.rnd;
  const pan = r() * 1.6 - 0.8;
  const fluteCall = r() < 0.35;
  if (fluteCall) {
    const base = 1850 + r() * 900;
    const g1 = a.voice(t, 0.055, 0.025, 0.16, pan);
    a.sweep(g1, t, base, base * 1.18, 0.17, 'triangle');
    const g2 = a.voice(t + 0.22, 0.05, 0.02, 0.22, pan);
    a.sweep(g2, t + 0.22, base * 1.16, base * 0.92, 0.23, 'sine', 24, 65);
    return 2.4 + r() * 4.5;
  }
  const base = 2500 + r() * 1600;
  const n = 2 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const at = t + i * (0.085 + r() * 0.045);
    const f = base * (1 + (r() - 0.5) * 0.16);
    const g = a.voice(at, 0.055 + r() * 0.03, 0.008, 0.075, pan);
    a.sweep(g, at, f, f * (1.2 + r() * 0.32), 0.08, 'sine', 34 + r() * 22, f * 0.06);
  }
  return 1.8 + r() * 4.2;
};

/** Field crickets: rapid 3-pulse wing stridulation with faint upper harmonic. */
const cricket =
  (pitch: number, pan: number): Caller =>
  (a, t) => {
    const r = a.rnd;
    for (let i = 0; i < 3; i++) {
      const at = t + i * 0.03;
      const g = a.voice(at, 0.018, 0.003, 0.017, pan);
      a.sweep(g, at, pitch, pitch * 0.985, 0.022, 'triangle', 120, pitch * 0.025);
    }
    return r() < 0.08 ? 2.2 + r() * 4 : 0.56 + r() * 0.22;
  };

/** Distant nocturnal owl: warm breathy wooden-flute hoot (hoo ... hoo-hoo). */
const owl: Caller = (a, t) => {
  const r = a.rnd;
  const pan = r() * 1.2 - 0.6;
  const pitch = 365 + r() * 45;
  for (const [dt, len] of OWL) {
    const g = a.voice(t + dt, 0.065, 0.07, len, pan);
    a.sweep(g, t + dt, pitch, pitch * 0.87, len + 0.06, 'triangle', 5.2, 7);
    const g2 = a.voice(t + dt + 0.02, 0.015, 0.05, len * 0.75, pan);
    a.sweep(g2, t + dt + 0.02, pitch * 2, pitch * 1.74, len * 0.8, 'sine');
  }
  return 16 + r() * 22;
};

const OWL = [
  [0, 0.48],
  [0.82, 0.24],
  [1.14, 0.44],
] as const;

const CALLERS: Record<Live, readonly Caller[]> = {
  day: [bird, (a, t) => bird(a, t) + 2.2],
  night: [cricket(4320, -0.55), cricket(4680, 0.3), cricket(5040, 0.72), owl],
};
