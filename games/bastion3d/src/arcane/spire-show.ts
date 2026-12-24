// The seven towers at work: light that climbs before a spell, the spell leaving, the high tower's sentence.
import { BLADE, SENTENCE, SPIRE } from '../data/arcane-lab.ts';
import { dice } from '../fx/dice.ts';
import { crawl } from '../sky/volt.ts';
import { groundY } from '../world/heights.ts';
import type { Loom } from './loom.ts';
import { WELLS } from './marks.ts';
import {
  easedTo,
  flash,
  ground,
  HUES,
  jar,
  partWay,
  type SignShow,
  starburst,
  streamer,
  VIOLET_BOLT,
} from './spells.ts';
import { SPIRES, type Spire } from './spires.ts';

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
  for (let k = 0; k < (w ? Math.min(SENTENCE.needs, w.fed) : 0); k++) {
    const turn = (k / SENTENCE.needs) * TAU8 + l.time * 1.5;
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
  const n = Math.round(s.charge * SENTENCE.needs);
  for (let k = 0; k < SENTENCE.needs; k++) {
    const turn = (k / SENTENCE.needs) * TAU8 + l.time * 0.8;
    l.glint(
      [x + Math.cos(turn) * 2.3, y + 0.4 * Math.sin(l.time * 2 + k), z + Math.sin(turn) * 2.3],
      k < n ? 1.5 : 0.4,
      k < n ? HUES.star : HUES.arcane,
      k < n ? 1.7 : 0.5,
    );
  }
}
/** The beam of the lance while it swings, from its crystal to the ground at the end of its reach. */
function lance(l: Loom, s: Spire, t: number): void {
  const a = t - SPIRE.T05.windup;
  if (a < 0 || a > BLADE.lasts) return;
  const from = s.muzzle();
  const far = ground(s.x + Math.sin(s.yaw) * BLADE.reach, s.z + Math.cos(s.yaw) * BLADE.reach, 0.3);
  const near = ground(s.x + Math.sin(s.yaw) * 11, s.z + Math.cos(s.yaw) * 11, 0.3);
  const on = easedTo(a, 0, 0.08) * (1 - easedTo(a, BLADE.lasts - 0.12, BLADE.lasts));
  // it comes down close before him and lies along the ground to its end
  l.storm.beam(from, near, 3.2 * on, HUES.arcane, s.x, 0.12);
  l.storm.beam(near, far, 3.6 * on, HUES.arcane, s.z, 0.12);
  l.storm.beam(from, near, 1.3 * on, HUES.pale, s.x + 1, 0.12);
  l.storm.beam(near, far, 1.5 * on, HUES.pale, s.z + 1, 0.12);
  l.glint(from, 6 + Math.sin(t * 60), HUES.arcane, 1.6 * on);
  for (let k = 0; k < 14; k++) {
    const p = partWay(near, far, dice(k + Math.floor(t * 24) * 17, 636));
    starburst(l, p, 3, 11, 0.55, HUES.arcane, ((t * 24) % 1) / 6, k + Math.floor(t * 24), 0.4, 8);
  }
  jar(0, 0.05 * on);
}
export function drawSpires(l: Loom, lag: number): void {
  for (const s of SPIRES) {
    if (s.id === 'T01') spring(l, s);
    else if (s.id === 'T05') lance(l, s, s.t - lag);
    if (s.id !== 'T01') gathering(l, s, s.t < 0 ? -1 : s.t - lag);
  }
}
const leaves =
  (hue: (typeof HUES)[keyof typeof HUES]): SignShow =>
  (l, s, a) => {
    if (a > 0.5) return;
    l.glint([s.x, s.y, s.z], 7, hue, 1.7 * flash(a, 0.3));
    starburst(l, [s.x, s.y, s.z], 26, 11, 0.5, hue, a, s.seed, 0.6, 4);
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
  domeup,
};
