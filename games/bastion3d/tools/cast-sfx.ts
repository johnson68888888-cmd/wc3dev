// Mixes the mountain lord's cast sounds: CC0 recordings already in sfx-atlas.mp3, pitched down and layered with
// synthesised weight, tearing rock and boiling melt. Writes sfx-casts.mp3 and its slice table.
// Run from games/bastion3d (needs ffmpeg): npm run sfx:casts
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { rng } from '@wc3dev/core';
import { addNoise, addSweep, polish, scatter } from '@wc3dev/sfx';

const RATE = 48000;
const DIR = 'src/assets/sfx';
const TABLE = 'SFX_CASTS';
/** Silence between clips, s: keeps the encoder from smearing one into the next. */
const GAP = 0.1;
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
class Mix {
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
const throbs = (start: number, end: number) => THROBS.map((c) => start + (end - start) * c);

const CLIPS: Record<string, () => Mix> = {
  // the fist goes up: the ground groans and cracks faster and faster, then the arm whips down
  heave: () =>
    new Mix(1.56, 1)
      .tape('cast:fire', 0, 0.45, 0.5, 0.62)
      .rush(1, 70, 240, 3.2, 0.8)
      .rubble(2, 34, 0.1, 1.35, 0.5, 0.75, 620)
      .shape((u) => 0.12 + 0.88 * u * u)
      .wide(3, (d, rnd) => addNoise(d, RATE, 1.34, 0.22, 300, 2400, 1.2, 'bp', 1.5, 0.2, 0.05, rnd))
      .done(1.5, 0.62),
  // the fist lands and the ground tears open away from him
  rift: () =>
    new Mix(3, 2)
      .tape('slam', 0, 0, 0.9, 0.86)
      .tape('boom', 0, 0, 0.8, 0.72)
      .tape('crash', 0, 0.05, 0.75, 0.8)
      .tape('splatFire', 0, 0.2, 0.6, 0.7)
      .weight(0, 96, 1.1, 0.26)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0.02, 0.6, 420, 3000, 1.1, 'bp', 1.2, 0.2, 0.1, rnd))
      .rubble(2, 30, 0.02, 0.36, 1, 0.8, 1100)
      .rubble(3, 26, 0.45, 1.3, 1.5, 0.35, 520)
      .boil(4, 0.25, 0.7, 0.7)
      .done(1.9, 0.95)
      .settle(0.38, 0.42),
  // three stones swell in the sky
  call: () =>
    new Mix(1.39, 3)
      .tape('thunder', 1, 0, 0.9, 0.62)
      .tape('cast:fire', 0, 0.2, 0.7, 0.55)
      .rush(1, 90, 700, 3, 0.8)
      .rubble(2, 18, 0.2, 1.1, 0.6, 0.4, 480)
      .shape((u) => 0.15 + 0.85 * u ** 1.6)
      .heart(throbs(0, 1.39), 0.8)
      .done(1.6, 0.72),
  // his hand comes down and they fall
  plunge: () =>
    new Mix(0.4, 4)
      .rush(1, 2600, 260, 2.4, 2)
      .rush(2, 900, 120, 2.4, 0.9)
      .mid((d) => addSweep(d, RATE, 0, 0.4, 900, 170, 0.22, 0.2, 0.3, 'tri'))
      .done(1.4, 0.8),
  // three landings, 41 ms apart
  stones: () => {
    const m = new Mix(3.4, 5);
    [0, 0.041, 0.083].forEach((t, i) => {
      m.tape('boom', i, t, 0.85, 0.66 - i * 0.05).weight(t, 100 - i * 12, 0.75, 0.24);
    });
    return m
      .tape('slam', 0, 0.02, 0.8, 0.75)
      .tape('crash', 1, 0.09, 0.8, 0.72)
      .tape('splatFire', 1, 0.16, 0.8, 0.6)
      .rubble(2, 44, 0.12, 1.7, 1.6, 0.45, 640)
      .boil(3, 0.2, 0.8, 0.85)
      .done(2, 0.97)
      .settle(0.3, 0.5);
  },
  // the light of the whole field is dragged into his chest
  inhale: () =>
    new Mix(1.35, 6)
      .tape('boom', 1, 1.35 - 2.086 / 1.1, 0.8, 1.1, true)
      .tape('cast:wind', 0, 0.1, 0.4, 0.7)
      .rush(1, 160, 3400, 2.6, 1.6)
      .rush(2, 60, 190, 2.6, 0.8)
      .rubble(3, 26, 0.3, 1, 0.5, 0.35, 900)
      .shape((u) => 0.08 + 0.92 * u * u)
      .heart(throbs(0.2, 1.35), 0.85)
      .done(1.6, 0.74),
  // and let go
  burst: () =>
    new Mix(3.6, 7)
      .wide(1, (d, rnd) => addNoise(d, RATE, 0, 0.12, 7000, 900, 0.8, 'lp', 1.6, 0.001, 0.025, rnd, 'white'))
      .tape('boom', 2, 0, 1, 0.55)
      .tape('boom', 0, 0.03, 0.8, 0.8)
      .tape('slam', 0, 0, 0.9, 0.68)
      .tape('thunder', 0, 0, 0.8, 0.75)
      .weight(0, 118, 1.3, 0.38)
      .wide(2, (d, rnd) => addNoise(d, RATE, 0.02, 1.4, 260, 2200, 0.8, 'bp', 1.1, 0.24, 0.3, rnd))
      .rubble(3, 36, 0.06, 0.9, 1.2, 0.5, 900)
      .boil(4, 0.2, 0.9, 0.9)
      .done(2.2, 0.98)
      .settle(0.35, 0.6),
  // everything thrown up comes down together
  drop: () =>
    new Mix(2.4, 8)
      .tape('crash', 0, 0, 0.9, 0.66)
      .tape('slam', 0, 0, 0.7, 0.8)
      .tape('splatFire', 0, 0.06, 0.6, 0.6)
      .weight(0, 82, 0.9, 0.22)
      .rubble(1, 48, 0, 1.2, 1.5, 0.6, 560)
      .boil(2, 0.1, 0.5, 0.6)
      .done(1.8, 0.85)
      .settle(0.18, 0.34),
};

const mixes = Object.entries(CLIPS).map(([key, make]) => [key, make()] as const);
const total = mixes.reduce((sum, [, m]) => sum + m.sides[0].length + GAP * RATE, GAP * RATE);
const out = new Float32Array(Math.round(total) * 2);
let at = Math.round(GAP * RATE);
const table: string[] = [];
for (const [key, m] of mixes) {
  m.sides.forEach((d, side) => {
    for (let i = 0; i < d.length; i++) out[(at + i) * 2 + side] = d[i];
  });
  table.push(`  'lord:${key}': [[${+(at / RATE).toFixed(4)}, ${m.dur}]],`);
  at += m.sides[0].length + Math.round(GAP * RATE);
}
const pipe = ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-'];
execFileSync('ffmpeg', ['-v', 'error', '-y', ...pipe, '-b:a', '160k', `${DIR}/sfx-casts.mp3`], {
  input: Buffer.from(out.buffer),
});
writeFileSync(
  `${DIR}/sfx-casts.ts`,
  `// Generated by tools/cast-sfx.ts: slices of sfx-casts.mp3, seconds.
import type { SfxAtlas } from '@wc3dev/sfx';

export const ${TABLE} = {
${table.join('\n')}
} as const satisfies SfxAtlas;
`,
);
