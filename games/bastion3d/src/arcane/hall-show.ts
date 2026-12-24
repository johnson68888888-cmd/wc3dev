// The halls at work: a city that hangs in the air, stars over the observatory, six elements running to one bowl, light
// in the crystals, leaves out of the open book, travellers' motes drawn into the arch.
import type { ArcaneId } from '../data/arcane-lab.ts';
import { dice } from '../fx/dice.ts';
import type { Tint } from '../fx/fire-stage.ts';
import { voltArc } from '../sky/volt.ts';
import type { Loom } from './loom.ts';
import { HUES, partWay, streamer, VIOLET_BOLT } from './spells.ts';

const TAU9 = Math.PI * 2;
/** A point `right`, `up` and `front` metres from the hall's foot, and how hard it works 0..1. */
interface Site {
  at(right: number, up: number, front: number): [number, number, number];
  work: number;
}
type HallShow = (l: Loom, s: Site) => void;

const city: HallShow = (l, s) => {
  // four tethers of light hold the rock over its place
  for (let k = 0; k < 4; k++) {
    const turn = k * 1.571 + 0.5;
    const foot = s.at(Math.cos(turn) * 4.2, -2.6, Math.sin(turn) * 4.2);
    voltArc(foot, s.at(0, 2, 0.6), l.time, 740 + k, 0.35 + 0.5 * s.work, 0.55 + 0.4 * s.work, VIOLET_BOLT);
    l.glint(foot, 1.1, HUES.arcane, 0.9);
  }
  for (let k = 0; k < 16; k++) {
    const turn = dice(k, 701) * TAU9 + l.time * (0.12 + 0.1 * dice(k, 702));
    const r = 5.5 + 4 * dice(k, 703);
    const size = 0.4 + 0.7 * dice(k, 704);
    const p = s.at(Math.cos(turn) * r, 1.5 + 7 * dice(k, 705) + 0.4 * Math.sin(l.time + k), Math.sin(turn) * r);
    l.storm.fire.rock.push(...p, size, size * 0.8, size, turn, l.time * 0.3 + k, 0, 0);
  }
  for (let k = 0; k < 26; k++) {
    const u = (l.time * 0.14 + dice(k, 706)) % 1;
    const turn = dice(k, 707) * TAU9 + u * 3;
    const r = 1 + 5 * u;
    l.glint(s.at(Math.cos(turn) * r, -3 + 9 * u, Math.sin(turn) * r), 0.6, HUES.arcane, 1.3 * Math.sin(Math.PI * u));
  }
};
/** The night sky it studies turns over the open dome. */
const college: HallShow = (l, s) => {
  for (let k = 0; k < 34; k++) {
    const [d1, d2] = [dice(k, 711), dice(k, 712)];
    const turn = d1 * TAU9 + l.time * (0.1 + 0.35 * s.work);
    const r = 2.5 + 5 * d2;
    const p = s.at(Math.cos(turn) * r, 18.5 + 2.6 * Math.sin(turn * 2 + k) * 0.5 + 2 * d2, -4.5 + Math.sin(turn) * r);
    l.glint(p, 0.6 + 0.9 * dice(k, 713), k % 3 ? HUES.star : HUES.arcane, 0.9 + 0.5 * Math.sin(l.time * 3 + k));
  }
};
const STONES: readonly Tint[] = [
  HUES.frost,
  [1.1, 0.4, 1.8],
  [1.8, 1.2, 0.3],
  [2, 0.25, 0.12],
  [0.2, 0.55, 2],
  [0.3, 1.5, 0.5],
];
const altar: HallShow = (l, s) => {
  const heart = s.at(0, 6.2, 0);
  const turnOf = Math.floor(l.time / 1.6) % 6;
  for (const [k, tint] of STONES.entries()) {
    const turn = (k / 6) * TAU9;
    const top = s.at(Math.sin(turn) * 5.6, 11, Math.cos(turn) * 5.6);
    const on = k === turnOf ? Math.sin(Math.PI * ((l.time / 1.6) % 1)) : 0;
    l.glint(top, 1.7 + 1.6 * on + s.work, tint, 0.9 + on);
    const at = (u: number): number[] => {
      const p = partWay(top, heart, u);
      return [p[0], p[1] + Math.sin(Math.PI * u) * 1.5, p[2]];
    };
    streamer(at, 12, 0.16, tint, 0.28 + 0.8 * Math.max(on, s.work), true);
    l.glint(at((l.time * 0.4 + k * 0.37) % 1), 0.8, tint, 1.2);
  }
  const tint = STONES[turnOf];
  l.storm.glow(...heart, 3 + 2 * s.work, tint, 0.7);
  for (let k = 0; k < 12; k++) {
    const u = (l.time * 0.5 + k / 12) % 1;
    const turn = k * 2.4 + l.time;
    l.glint(
      [heart[0] + Math.cos(turn) * u, heart[1] + u * 3, heart[2] + Math.sin(turn) * u],
      0.6,
      STONES[k % 6],
      1.3 * (1 - u),
    );
  }
};
/** Tops of its five crystals: right, up, front. */
const VEINS = [
  [-9, 8.6, 1],
  [-5.8, 12.8, -0.5],
  [-0.4, 15.8, -2.5],
  [5.4, 12, -1],
  [9, 8.6, 0.8],
] as const;
const mine: HallShow = (l, s) => {
  for (const [k, [x, y, z]] of VEINS.entries()) {
    const beat = 0.5 + 0.5 * Math.sin(l.time * 1.7 - k * 1.1);
    const p = s.at(x, y * 0.82, z);
    l.storm.glow(...p, 3 + beat, HUES.arcane, 0.25 + 0.25 * beat + 0.4 * s.work);
    l.glint(s.at(x, y, z), 1.6, HUES.arcane, 0.6 + 0.8 * beat);
    for (let n = 0; n < 4; n++) {
      const u = (l.time * 0.25 + dice(k * 4 + n, 721)) % 1;
      l.glint(s.at(x + Math.sin(u * 6 + n) * 0.9, y * 0.6 + u * 6, z), 0.45, HUES.arcane, 1.3 * Math.sin(Math.PI * u));
    }
    if (k < 4 && (l.time * 0.7 + k * 0.29) % 1 < 0.16) {
      const [nx, ny, nz] = VEINS[k + 1];
      voltArc(p, s.at(nx, ny * 0.82, nz), l.time, k, 0.6, 0.9, VIOLET_BOLT);
    }
  }
};
const library: HallShow = (l, s) => {
  const n = 22 + Math.round(26 * s.work);
  for (let k = 0; k < n; k++) {
    const [d1, d2] = [dice(k, 731), dice(k, 732)];
    const u = (l.time * (0.07 + 0.12 * s.work) + d1) % 1;
    const turn = d2 * TAU9 + u * 5;
    const r = 0.8 + 5 * u;
    const size = 0.8 * Math.min(1, u * 8, (1 - u) * 5);
    l.pages.put(
      s.at(Math.cos(turn) * r, 13 + 7 * u, Math.sin(turn) * r),
      -turn,
      0.4 * Math.sin(l.time * 2 + k),
      0.6 * d1,
      size,
      0.8 + s.work * 2,
    );
  }
  l.storm.glow(...s.at(0, 13.5, 0), 4, HUES.dawn, 0.35 + 0.5 * s.work);
  // the seal on its door
  l.glint(s.at(0, 4.9, 7.4), 1.6, [2, 0.3, 0.2], 0.8 + 0.4 * Math.sin(l.time * 2));
};
const arch: HallShow = (l, s) => {
  l.storm.glow(...s.at(0, 6.2, 0.4), 6, HUES.arcane, 0.22 + 0.4 * s.work);
  l.glint(s.at(0, 12.4, 0.5), 2.2, HUES.arcane, 1.2);
  for (let k = 0; k < 30; k++) {
    const [d1, d2] = [dice(k, 741), dice(k, 742)];
    const u = (l.time * (0.22 + 0.3 * s.work) + d1) % 1;
    const out = (1 - u) ** 1.4;
    const p = s.at((d2 - 0.5) * 9 * out, 5.8 + (dice(k, 743) - 0.5) * 7 * out, 5 * out + 0.1);
    l.glint(p, 0.5, k % 4 ? HUES.arcane : HUES.dawn, 1.4 * Math.sin(Math.PI * u));
  }
};
export const HALL_SHOWS: Partial<Record<ArcaneId, HallShow>> = {
  B01: city,
  B02: college,
  B03: altar,
  B04: mine,
  B05: library,
  B06: arch,
};
