// What the cast sounds are mixed from: recordings of sfx-atlas.mp3 and layers of synthesised weight, stone and water.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { rng } from '@wc3dev/core';
import { addFmHit, addNoise, addSweep, polish, scatter } from '@wc3dev/sfx';

export const RATE = 48000;
export const DIR = 'src/assets/sfx';
type Side = Float32Array;

const raw = execFileSync('ffmpeg', ['-v', 'error', '-t', '110', '-i', `${DIR}/sfx-atlas.mp3`, '-f', 'f32le', '-'], {
  maxBuffer: 1 << 27,
});
const pcm = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));

/** Start and length (s) of the recordings used, read from the atlas's own table. */
function slice(key: string, take: number): readonly [number, number] {
  const table = readFileSync(`${DIR}/sfx-atlas.ts`, 'utf8');
  const at = table.search(new RegExp(`^  '?${key}'?: \\[`, 'm'));
  if (at < 0) throw Error(`No recording ${key}`);
  const found = [...table.slice(at, table.indexOf('],\n  ', at) + 400).matchAll(/\[(\d[\d.]*), (\d[\d.]*)\]/g)][take];
  return [Number(found[1]), Number(found[2])];
}

/** One clip being mixed: two sides with their own noise, so the roar is wide and the weight stays in the middle. */
export class Mix {
  readonly sides: readonly [Side, Side];
  readonly dur: number;
  private readonly seed: number;
  constructor(dur: number, seed: number) {
    this.dur = dur;
    this.seed = seed;
    const n = Math.round(dur * RATE);
    this.sides = [new Float32Array(n), new Float32Array(n)];
  }
  /** The same on both sides. */
  mid(add: (d: Side) => void): this {
    for (const d of this.sides) add(d);
    return this;
  }
  /** Different noise on each side. */
  wide(salt: number, add: (d: Side, rnd: () => number) => void): this {
    this.sides.forEach((d, i) => {
      add(d, rng(this.seed * 977 + salt * 31 + i + 1));
    });
    return this;
  }
  /** A recording from the atlas at `at` s, `speed` times as fast (slower is deeper and bigger). */
  tape(key: string, take: number, at: number, gain: number, speed = 1, backwards = false): this {
    const [start, len] = slice(key, take);
    const from = Math.round(start * RATE);
    const n = Math.round(len * RATE);
    this.sides.forEach((d, side) => {
      const i0 = Math.round(at * RATE);
      for (let i = Math.max(0, -i0); i / RATE < len / speed && i0 + i < d.length; i++) {
        const p = backwards ? n - 2 - i * speed : i * speed;
        const k = Math.floor(p);
        if (k < 0 || k >= n - 1) continue;
        const a = pcm[(from + k) * 2 + side];
        d[i0 + i] += (a + (pcm[(from + k + 1) * 2 + side] - a) * (p - k)) * gain;
      }
    });
    return this;
  }
  /** Multiplies all so far by `f(0..1 of the clip)`. */
  shape(f: (u: number) => number): this {
    return this.mid((d) => {
      for (let i = 0; i < d.length; i++) d[i] *= f(i / d.length);
    });
  }
  /** Stones breaking off or landing: `n` of them over `span` s, crowding late when `skew` < 1. */
  rubble(salt: number, n: number, at: number, span: number, skew: number, amp: number, pitch: number): this {
    return this.wide(salt, (d, rnd) =>
      scatter(n, at, span, skew, rnd, (t) => {
        const f = pitch * (0.6 + rnd() * 1.3);
        const loud = amp * (0.35 + rnd() * 0.65);
        addNoise(d, RATE, t, 0.12, f * 2, f * 0.7, 1.4, 'bp', loud, 0.001, 0.02 + rnd() * 0.03, rnd, 'white');
        addSweep(d, RATE, t, 0.12, f * 0.24, f * 0.1, loud * 0.6, 0.001, 0.035);
      }),
    );
  }
  /** Melt settling after a blow: a dark boil and the hiss of the crust closing. */
  boil(salt: number, at: number, amp: number, fade: number): this {
    return this.wide(salt, (d, rnd) => {
      const left = this.dur - at;
      addNoise(d, RATE, at, left, 900, 110, 0.8, 'lp', amp, 0.05, fade, rnd, 'pink');
      addNoise(d, RATE, at + 0.1, left, 5200, 2600, 0.8, 'bp', amp * 0.22, 0.2, fade * 0.8, rnd, 'white');
      scatter(22, at + 0.15, left * 0.7, 1.3, rnd, (t, u) => {
        const f = 130 + rnd() * 190;
        addSweep(d, RATE, t, 0.09, f, f * 2.1, amp * 0.3 * (1 - u * 0.6), 0.012, 0.03);
      });
    });
  }
  /** The weight of a blow: a pressure drop far below the drums, and its knock. */
  weight(at: number, f: number, amp: number, fade: number): this {
    return this.mid((d) => {
      addSweep(d, RATE, at, fade * 4, f, 27, amp, 0.004, fade);
      addSweep(d, RATE, at, 0.2, f * 2.4, f * 0.6, amp * 0.5, 0.002, 0.05, 'tri');
    });
  }
  /** Heartbeats at `beats` (s), each stronger than the last. */
  heart(beats: readonly number[], amp: number): this {
    beats.forEach((t, i) => {
      this.weight(t - 0.04, 74, amp * (0.45 + (0.55 * (i + 1)) / beats.length), 0.075);
    });
    return this;
  }
  /** Breath drawn or stone falling: noise sweeping from `f0` to `f1` Hz over the clip. */
  rush(salt: number, f0: number, f1: number, amp: number, q = 1.3): this {
    return this.wide(salt, (d, rnd) => addNoise(d, RATE, 0, this.dur, f0, f1, q, 'bp', amp, this.dur, 1, rnd, 'pink'));
  }
  /** A coil under load, gliding from `f0` to `f1` Hz over `len` s, its overtones a little apart on each side. */
  hum(at: number, len: number, f0: number, f1: number, amp: number): this {
    this.sides.forEach((d, i) => {
      for (const [k, part] of [1, 0.55, 0.3, 0.16].entries())
        addSweep(d, RATE, at, len, f0 * (k + 1), f1 * (k + 1) * (1 + 0.004 * i), amp * part, len * 0.6, len, 'tri');
    });
    return this;
  }
  /** Current jumping: `n` hard cracks over `span` s. */
  arcs(salt: number, n: number, at: number, span: number, skew: number, amp: number): this {
    return this.wide(salt, (d, rnd) =>
      scatter(n, at, span, skew, rnd, (t, u) => {
        const loud = amp * (0.3 + rnd() * 0.7) * (1 - 0.4 * u);
        addNoise(
          d,
          RATE,
          t,
          0.07,
          9000,
          2600 + rnd() * 1500,
          0.9,
          'bp',
          loud,
          0.0005,
          0.008 + rnd() * 0.014,
          rnd,
          'white',
        );
        addSweep(d, RATE, t, 0.05, 2400 + rnd() * 1800, 300, loud * 0.35, 0.0005, 0.012);
      }),
    );
  }
  /** Steel struck: big plates low, locks high. */
  steel(at: number, f: number, amp: number, fade: number): this {
    return this.mid((d) => {
      addFmHit(d, RATE, at, fade * 5, f, f * 1.41, 3.2, amp, fade);
      addFmHit(d, RATE, at, fade * 3, f * 2.76, f * 3.9, 1.8, amp * 0.4, fade * 0.5);
    });
  }
  /** Water thrown: a sheet of it from `f0` to `f1` Hz that swells for `rise` s and thins out. */
  spray(salt: number, at: number, len: number, f0: number, f1: number, amp: number, rise: number, fade: number): this {
    return this.wide(salt, (d, rnd) => {
      addNoise(d, RATE, at, len, f0, f1, 0.7, 'bp', amp, rise, fade, rnd, 'pink');
      addNoise(d, RATE, at, len, f0 * 2.6, f1 * 2.2, 0.8, 'bp', amp * 0.35, rise, fade * 0.7, rnd, 'white');
    });
  }
  /** Drops and bubbles: each a short chirp upwards, the small ones high. */
  drops(salt: number, n: number, at: number, span: number, skew: number, amp: number, pitch: number): this {
    return this.wide(salt, (d, rnd) =>
      scatter(n, at, span, skew, rnd, (t, u) => {
        const f = pitch * (0.5 + rnd() * 1.4);
        const loud = amp * (0.3 + rnd() * 0.7) * (1 - u * 0.4);
        addSweep(d, RATE, t, 0.1, f, f * (1.5 + rnd() * 0.9), loud, 0.004, 0.012 + 9 / f);
      }),
    );
  }
  /** Something vast calling under water, gliding through `notes` (Hz), each `step` s long. */
  call(at: number, notes: readonly number[], step: number, amp: number): this {
    return this.mid((d) => {
      for (let i = 0; i + 1 < notes.length; i++)
        for (const [k, part] of [1, 0.5, 0.28, 0.12].entries())
          addSweep(
            d,
            RATE,
            at + i * step,
            step * 1.25,
            notes[i] * (k + 1),
            notes[i + 1] * (k + 1),
            amp * part,
            0.12,
            step,
          );
    });
  }
  done(drive: number, peak: number): this {
    return this.mid((d) => polish(d, RATE, drive, peak));
  }
  /** Full for `hold` s, then gone within a few `fade`: a blow is over quickly, only its embers linger. */
  settle(hold: number, fade: number): this {
    return this.shape((u) => {
      const t = u * this.dur - hold;
      return (t < 0 ? 1 : 0.88 * Math.exp(-t / fade) + 0.12) * Math.min(1, (1 - u) * 5);
    });
  }
}

/** Where the throb of a charge peaks, as a share of it (data/cast-beat.ts `throbOf`). */
const THROBS = [0.25, 0.568, 0.804, 1] as const;
export const throbs = (start: number, end: number): number[] => THROBS.map((c) => start + (end - start) * c);
