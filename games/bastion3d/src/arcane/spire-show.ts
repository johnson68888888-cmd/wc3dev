// The seven towers at work: light that climbs before a spell, the spell leaving, the high tower's sentence.
import { SPIRE } from '../data/arcane-lab.ts';
import { dice } from '../fx/dice.ts';
import { crawl } from '../sky/volt.ts';
import { groundY } from '../world/heights.ts';
import type { Loom } from './loom.ts';
import { WELLS } from './marks.ts';
import {
  dustWave,
  easedTo,
  flash,
  ground,
  HUES,
  jar,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
  VIOLET_BOLT,
} from './spells.ts';
import { SPIRE_DOOM, SPIRES, type Spire } from './spires.ts';

const TAU8 = Math.PI * 2;
const HUE = {
  T01: HUES.frost,
  T02: HUES.fire,
  T03: HUES.thunder,
  T04: HUES.frost,
  T05: HUES.arcane,
  T06: HUES.pale,
  T07: HUES.arcane,
};
/** The spring gives to every tower on its ground. */
function spring(l: Loom, s: Spire): void {
  const y = groundY(s.x, s.z);
  const { range } = SPIRE.T01;
  l.storm.glow(s.x, y + 3.6, s.z, 3.4, HUES.frost, 0.42 + 0.08 * Math.sin(l.time * 2));
  for (let k = 0; k < 14; k++) {
    const u = (l.time * 0.35 + k / 14) % 1;
    const turn = k * 2.4 + l.time;
    l.glint(
      [s.x + Math.cos(turn) * (0.4 + u), y + 2.6 + u * 3, s.z + Math.sin(turn) * (0.4 + u)],
      0.42,
      HUES.frost,
      1.2 * (1 - u),
    );
  }
  for (const o of SPIRES) {
    if (o === s || Math.hypot(o.x - s.x, o.z - s.z) > range) continue;
    const to = o.muzzle();
    const from = [s.x, y + 3.6, s.z];
    const at = (u: number): number[] => {
      const p = partWay(from, to, u);
      return [p[0], p[1] + Math.sin(Math.PI * u) * 2.4, p[2]];
    };
    streamer(at, 14, 0.05, HUES.frost, 0.5, true);
    for (let k = 0; k < 3; k++) l.glint(at((l.time * 0.5 + k / 3) % 1), 0.6, HUES.frost, 1.1);
  }
  const w = WELLS.find((q) => q.x === s.x && q.z === s.z);
  for (let k = 0; k < (w ? Math.min(SPIRE_DOOM.needs, w.fed) : 0); k++) {
    const turn = (k / SPIRE_DOOM.needs) * TAU8 + l.time * 1.5;
    l.glint([s.x + Math.cos(turn) * 1.7, y + 5, s.z + Math.sin(turn) * 1.7], 1.3, HUES.star, 1.6);
  }
}
function gathering(l: Loom, s: Spire, t: number): void {
  const { windup } = SPIRE[s.id];
  const [x, y, z] = s.muzzle();
  const u = t >= 0 && t < windup ? easedTo(t, 0, windup) : 0;
  const hue = HUE[s.id];
  if (s.id === 'T07') sentence(l, s, x, y, z);
  if (s.id === 'T02') l.storm.fire.flame(x, y - 0.4, z, 0.9 + 1.5 * u, 0.9 + 0.7 * u, 11, 1);
  if (s.id === 'T03') crawl(x, y, z, 0.8 + 0.6 * u, l.time, 5, 3 + Math.round(8 * u), 0.5 + 0.5 * u, VIOLET_BOLT);
  if (u <= 0) return;
  l.glint([x, y, z], 1.5 + 3.5 * u, hue, 0.4 + 1.4 * u);
  l.storm.glow(x, y, z, 1.5 + 2 * u, hue, 0.5 * u);
  for (let k = 0; k < 10; k++) {
    const v = (t * 1.8 + k / 10) % 1;
    const turn = k * 2.4 + t * 3;
    const r = 1.9 * (1 - v);
    l.glint([x + Math.cos(turn) * r, y - 2.4 * (1 - v), z + Math.sin(turn) * r], 0.5, hue, 1.2 * v * u);
  }
}
/** The high tower's orb: one star for every pairing it has been told of. */
function sentence(l: Loom, s: Spire, x: number, y: number, z: number): void {
  l.storm.glow(x, y, z, 2 + 2.6 * s.charge, HUES.arcane, 0.3 + 0.7 * s.charge);
  const n = Math.round(s.charge * SPIRE_DOOM.needs);
  for (let k = 0; k < SPIRE_DOOM.needs; k++) {
    const turn = (k / SPIRE_DOOM.needs) * TAU8 + l.time * 0.8;
    l.glint(
      [x + Math.cos(turn) * 2.3, y + 0.4 * Math.sin(l.time * 2 + k), z + Math.sin(turn) * 2.3],
      k < n ? 1.5 : 0.4,
      k < n ? HUES.star : HUES.arcane,
      k < n ? 1.7 : 0.5,
    );
  }
}
export function drawSpires(l: Loom, lag: number): void {
  for (const s of SPIRES) {
    if (s.id === 'T01') spring(l, s);
    else gathering(l, s, s.t < 0 ? -1 : s.t - lag);
  }
}
const leaves =
  (hue: (typeof HUES)[keyof typeof HUES]): SignShow =>
  (l, s, a) => {
    if (a > 0.5) return;
    l.glint([s.x, s.y, s.z], 4.5, hue, 1.7 * flash(a, 0.3));
    starburst(l, [s.x, s.y, s.z], 14, 7, 0.4, hue, a, s.seed, 0.5, 4);
  };
const lancet: SignShow = (l, s, a) => {
  if (a > 0.8) return;
  jar(a, 0.05);
  const from = [s.x, s.y, s.z];
  const d = Math.hypot(s.path[0] - s.x, s.path[2] - s.z) || 1;
  const far = Math.max(d, s.size) / d;
  const end = ground(s.x + (s.path[0] - s.x) * far, s.z + (s.path[2] - s.z) * far, 0.7);
  l.storm.beam(from, end, 2, HUES.arcane, s.seed, a / 0.6);
  l.storm.beam(from, end, 1, HUES.pale, s.seed + 1, a / 0.35);
  for (let k = 1; k < 9; k++)
    starburst(l, partWay(from, end, k / 9), 4, 6, 0.5, HUES.arcane, a - k * 0.01, s.seed + k, 0.6);
};
const omen: SignShow = (l, s, a) => {
  if (a > SPIRE_DOOM.warns + 0.2) return;
  const on = easedTo(a, 0, 0.2) * (1 - span(a, SPIRE_DOOM.warns, SPIRE_DOOM.warns + 0.2));
  const u = span(a, 0, 0.45);
  const sky = [s.x, s.y + 24, s.z];
  const at = (k: number): number[] => {
    const p = partWay(s.path, sky, k);
    return [p[0], p[1] + Math.sin(Math.PI * k) * 6, p[2]];
  };
  streamer(
    (k) => at(Math.max(0, u - 0.5) + (u - Math.max(0, u - 0.5)) * k),
    14,
    0.7,
    HUES.arcane,
    1 - span(a, 0.45, 0.8),
  );
  for (let k = 0; k < 40; k++) {
    const turn = (k / 40) * TAU8 + a * 0.8;
    const r = s.size * (1.25 - 0.25 * easedTo(a, 0, SPIRE_DOOM.warns));
    l.glint(
      ground(s.x + Math.cos(turn) * r, s.z + Math.sin(turn) * r, 0.12),
      0.6,
      k % 4 ? HUES.arcane : HUES.star,
      on * 1.2,
    );
  }
};
const doom: SignShow = (l, s, a) => {
  if (a > 1.8) return;
  jar(a, 0.03 * s.size, 0.3);
  const y = groundY(s.x, s.z);
  if (a < 0.22) {
    streamer(
      (u) => [s.x - 5 * (1 - u), y + 20 * (1 - u), s.z - 3 * (1 - u)],
      8,
      0.5 * s.size,
      HUES.arcane,
      1 - a / 0.22,
    );
    streamer(
      (u) => [s.x - 5 * (1 - u), y + 20 * (1 - u), s.z - 3 * (1 - u)],
      8,
      0.22 * s.size,
      HUES.star,
      1 - a / 0.22,
    );
  }
  l.storm.glow(s.x, y + 1.2, s.z, s.size * 1.9, HUES.arcane, 1.3 * flash(a, 0.3));
  l.storm.ring(s.x, y, s.z, s.size * 1.1, HUES.arcane, s.seed, a / 0.45);
  starburst(l, [s.x, y + 0.8, s.z], 14 * s.size, 13, 0.6, HUES.star, a, s.seed, 1, 10);
  for (let k = 0; k < 10; k++) {
    const turn = dice(k + s.seed, 631) * TAU8;
    const v = 4 + 5 * dice(k + s.seed, 632);
    const w = 0.4 * (1 - easedTo(a, 1, 1.6));
    l.storm.fire.rock.push(
      s.x + Math.cos(turn) * v * a,
      y + Math.max(0.05, 8 * a - 10 * a * a),
      s.z + Math.sin(turn) * v * a,
      w,
      w * 0.7,
      w,
      turn,
      a * 6,
      0,
      1 - a * 0.6,
    );
  }
  dustWave(l, s.x, s.z, s.size * 1.2, 8, a, s.seed, 1);
};
const domeup: SignShow = (l, s, a) => {
  if (a > 0.8) return;
  l.storm.ring(s.x, s.y, s.z, s.size, HUES.pale, s.seed, a / 0.8);
};
export const SPIRE_SIGNS: Readonly<Record<string, SignShow>> = {
  'cast-T02': leaves(HUES.fire),
  'cast-T03': leaves(HUES.thunder),
  'cast-T04': leaves(HUES.frost),
  'cast-T05': leaves(HUES.arcane),
  'cast-T07': leaves(HUES.arcane),
  lancet,
  omen,
  doom,
  domeup,
};
