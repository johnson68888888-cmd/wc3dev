// The seven towers at work: light that climbs before a spell, the spell leaving, the high tower's sentence.
import { BLADE, SENTENCE, SPIRE } from '../data/arcane-lab.ts';
import { dice } from '../fx/dice.ts';
import { crawl } from '../sky/volt.ts';
import { groundY } from '../world/heights.ts';
import { rubble } from './debris.ts';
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
  const { range, size } = SPIRE.T01;
  const high = 3.6 * size;
  l.storm.glow(s.x, y + high, s.z, 3.4 * size, HUES.frost, 0.42 + 0.08 * Math.sin(l.time * 2));
  for (let k = 0; k < 14; k++) {
    const u = (l.time * 0.35 + k / 14) % 1;
    const turn = k * 2.4 + l.time;
    l.glint(
      [s.x + Math.cos(turn) * (0.4 + u) * size, y + (2.6 + u * 3) * size, s.z + Math.sin(turn) * (0.4 + u) * size],
      0.42,
      HUES.frost,
      1.2 * (1 - u),
    );
  }
  for (const o of SPIRES) {
    if (o === s || Math.hypot(o.x - s.x, o.z - s.z) > range) continue;
    const to = o.muzzle();
    const from = [s.x, y + high, s.z];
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
    l.glint(
      [s.x + Math.cos(turn) * 1.7 * size, y + 5 * size, s.z + Math.sin(turn) * 1.7 * size],
      1.3 * size,
      HUES.star,
      1.6,
    );
  }
}
function gathering(l: Loom, s: Spire, t: number): void {
  const { windup, size } = SPIRE[s.id];
  const [x, y, z] = s.muzzle();
  const u = t >= 0 && t < windup ? easedTo(t, 0, windup) : 0;
  const hue = HUE[s.id];
  if (s.id === 'T07') sentence(l, s, x, y, z);
  if (s.id === 'T02') l.storm.fire.flame(x, y - 0.4 * size, z, (0.9 + 1.5 * u) * size, (0.9 + 0.7 * u) * size, 11, 1);
  if (s.id === 'T03')
    crawl(x, y, z, (0.8 + 0.6 * u) * size, l.time, 5, 3 + Math.round(8 * u), 0.5 + 0.5 * u, VIOLET_BOLT);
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
  const { size } = SPIRE.T07;
  l.storm.glow(x, y, z, (2 + 2.6 * s.charge) * size, HUES.arcane, 0.3 + 0.7 * s.charge);
  const n = Math.round(s.charge * SENTENCE.needs);
  for (let k = 0; k < SENTENCE.needs; k++) {
    const turn = (k / SENTENCE.needs) * TAU8 + l.time * 0.8;
    l.glint(
      [x + Math.cos(turn) * 2.3 * size, y + 0.4 * Math.sin(l.time * 2 + k), z + Math.sin(turn) * 2.3 * size],
      k < n ? 1.5 : 0.4,
      k < n ? HUES.star : HUES.arcane,
      k < n ? 1.7 : 0.5,
    );
  }
}
/** The lance's beam: one straight line from its crystal to the foot that draws the cut. */
function lance(l: Loom, s: Spire, t: number): void {
  const a = t - SPIRE.T05.windup;
  if (a < 0 || a > BLADE.lasts + 0.1) return;
  const { yaw, dip, foot } = s.beamAt(Math.min(1, a / BLADE.lasts));
  const from = s.muzzle(yaw, dip);
  const to = ground(foot[0], foot[1], 0.1);
  const on = easedTo(a, 0, 0.06) * (1 - easedTo(a, BLADE.lasts, BLADE.lasts + 0.1));
  l.storm.beam(from, to, 3.7 * on, HUES.arcane, s.x, 0.12);
  l.storm.beam(from, to, 1.7 * on, HUES.pale, s.x + 1, 0.12);
  l.glint(from, 5 + Math.sin(t * 60), HUES.arcane, 1.5 * on);
  l.glint([to[0], to[1] + 0.5, to[2]], 6 + Math.sin(t * 47), HUES.arcane, 1.5 * on);
  const n = Math.floor(t * 30);
  for (let k = 0; k < 4; k++) starburst(l, to, 7, 15, 0.5, HUES.arcane, (t * 30 - n + k) / 16, n - k, 0.5, 11);
  jar(0, 0.03 * on);
}
/** One piece of the cut the lance's foot drew: a glowing furrow, then the ground at its end goes up. */
const scar: SignShow = (l, s, a) => {
  if (a > 2.6) return;
  const { x, z, yaw, size, seed } = s;
  const end = [x + Math.sin(yaw) * size, z + Math.cos(yaw) * size];
  const heat = 1 - easedTo(a, 0.8, 2.6);
  l.crack([x, z], end, 1.7, HUES.arcane, heat, seed);
  // splits running off to one side and the other
  const off = yaw + (seed % 2 ? 1 : -1) * (0.7 + 0.5 * dice(seed, 771));
  const long = 1.4 + 1.6 * dice(seed, 772);
  l.crack(end, [end[0] + Math.sin(off) * long, end[1] + Math.cos(off) * long], 0.7, HUES.arcane, heat * 0.6, seed + 1);
  const b = a - BLADE.after;
  if (b < 0) return;
  const at = { ...s, x: end[0], z: end[1] };
  const y = groundY(at.x, at.z);
  jar(b, 0.02);
  rubble(l, at, 13, 13, 0.8, b, 0);
  l.storm.glow(at.x, y + 1.2, at.z, 5.5, HUES.arcane, 0.9 * flash(b, 0.35));
  l.glint([at.x, y + 1, at.z], 10, HUES.arcane, 1.7 * flash(b, 0.3));
  starburst(l, [at.x, y + 0.3, at.z], 26, 21, 0.7, HUES.arcane, b, seed, 1.6, 16);
  for (let k = 0; k < 4; k++) {
    const turn = dice(k + seed, 773) * Math.PI * 2;
    l.storm.dust(
      at.x + Math.cos(turn) * (0.6 + b),
      y + 0.9 + 3.6 * b,
      at.z + Math.sin(turn) * (0.6 + b),
      3.8 + 3 * b,
      seed + k,
      b / 1.3,
    );
  }
};
/** The farthest a tower's own light goes from it (m). */
const REACH = SPIRE.T05.range;
export function drawSpires(l: Loom, lag: number, sees: (x: number, z: number, r: number) => boolean): void {
  for (const s of SPIRES) {
    if (!sees(s.x, s.z, REACH)) continue;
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
export const SPIRE_SIGNS: Readonly<Record<string, SignShow>> = {
  'cast-T02': leaves(HUES.fire),
  'cast-T03': leaves(HUES.thunder),
  'cast-T04': leaves(HUES.frost),
  'cast-T05': leaves(HUES.arcane),
  'cast-T07': leaves(HUES.arcane),
  domeup: leaves(HUES.pale),
  scar,
};
