// The great spells of the court's towers as they are seen: the dragon's breath, the bolt out of the sky, the comet of
// ice, the ground cut open, the dome that bursts.
import { BLADE, BREATH, COMET } from '../data/arcane-lab.ts';
import { dice } from '../fx/dice.ts';
import { voltArc } from '../sky/volt.ts';
import { groundY } from '../world/heights.ts';
import { rends, rubble } from './debris.ts';
import type { Loom } from './loom.ts';
import {
  dustWave,
  easedTo,
  flash,
  ground,
  HUES,
  iceburst,
  jar,
  partWay,
  type SignShow,
  span,
  starburst,
  streamer,
  VIOLET_BOLT,
} from './spells.ts';

const TAU9 = Math.PI * 2;
type S = Parameters<SignShow>[1];
/** The ground it passed over goes on burning, thick in the middle and torn at the edges. */
function firesea(l: Loom, s: S, a: number): void {
  const { lasts, half, burns } = BREATH;
  for (let k = 0; k < 40; k++) {
    const u = dice(k + s.seed, 742);
    const age = a - 0.2 - u * lasts;
    if (age <= 0) continue;
    const off = (dice(k + s.seed, 743) + dice(k + s.seed, 744) - 1) * 4.2;
    const f = (2 * u - 1) * half;
    const x = s.x + Math.sin(s.yaw) * f + Math.cos(s.yaw) * off;
    const z = s.z + Math.cos(s.yaw) * f - Math.sin(s.yaw) * off;
    const left =
      easedTo(age, 0, 0.25) * (1 - easedTo(a, lasts + burns * (0.4 + 0.4 * dice(k + s.seed, 745)), lasts + burns));
    const h = (1.2 + 1.7 * dice(k + s.seed, 746)) * left * (0.85 + 0.15 * Math.sin(a * 7 + k));
    l.storm.fire.hearth(x, groundY(x, z) - 0.1, z, h, 2.6, s.seed + k, 0.85);
  }
}
/** Fire pours out of the dragon's jaws in one thick stream and is drawn across the crowd from side to side. */
const breath: SignShow = (l, s, a) => {
  const { lasts, half, burns } = BREATH;
  if (a < lasts + burns) firesea(l, s, a);
  if (a > lasts + 1) return;
  const on = easedTo(a, 0, 0.1) * (1 - easedTo(a, lasts + 0.02, lasts + 0.2));
  const swing = (t: number): number[] => {
    const f = (2 * span(t, 0.12, 0.12 + lasts) - 1) * half;
    return ground(s.x + Math.sin(s.yaw) * f, s.z + Math.cos(s.yaw) * f, 0.4);
  };
  if (on > 0.02) {
    for (let k = 0; k < 30; k++) {
      // what is further out left the jaws earlier
      const u = (k / 30 + a * 2.6) % 1;
      const to = swing(a - u * 0.14);
      const p = partWay(s.path, to, u);
      const w = 1.6 + 4.4 * u;
      const d = Math.hypot(to[0] - s.path[0], to[1] - s.path[1], to[2] - s.path[2]) || 1;
      const way = l.storm.fire.at(0, 0).set((to[0] - s.path[0]) / d, (to[1] - s.path[1]) / d, (to[2] - s.path[2]) / d);
      l.storm.fire.flame(p[0], p[1], p[2], (4 + 4.5 * u) * on, w * on, s.seed + k * 3, 1, way);
    }
    l.glint(s.path, 5, HUES.fire, 1.5 * on);
    jar(0, 0.03 * on);
  }
  // where it has passed, the ground goes up
  for (let k = 0; k < 15; k++) {
    const u = (k + 0.5) / 15;
    const age = a - 0.12 - u * lasts;
    if (age <= 0 || age > 0.95) continue;
    const [x, y, z] = swing(0.12 + u * lasts);
    const h = 7.5 * Math.sin(Math.PI * Math.min(1, age / 0.95) ** 0.4) * (0.75 + 0.5 * dice(k + s.seed, 741));
    l.storm.fire.flame(x, y - 0.4, z, h, 3.2, s.seed + k, 1);
    l.storm.fire.flame(x, y - 0.4, z, h * 0.6, 4, s.seed + k + 40, 0.95);
    l.storm.fire.plume(x, y + 1.5, z, h * 1.1, 3.4, s.seed + k, Math.min(0.99, age / 0.95));
    starburst(l, [x, y + 0.8, z], 7, 13, 0.45, HUES.fire, age, s.seed + k, 0.9, 9);
    if (age < 0.05) l.storm.fire.field.ring(x, z, 0, 2.2, 1, 0.5);
  }
};
/** Before it falls: threads of light run up from the crowd, and the sky answers. */
const stormeye: SignShow = (l, s, a) => {
  if (a > 0.32) return;
  const u = a / 0.32;
  for (let k = 0; k < 7; k++) {
    const turn = (k / 7) * TAU9 + s.seed;
    const r = s.size * (1 - 0.75 * u);
    const foot = ground(s.x + Math.cos(turn) * r, s.z + Math.sin(turn) * r, 0.1) as [number, number, number];
    voltArc(foot, [s.x, s.y + 5 + 5 * u, s.z], l.time, s.seed + k, 0.35, u, VIOLET_BOLT, 0.8);
  }
  l.glint([s.x, s.y + 34, s.z], 14 * u, HUES.thunder, 1.2 * u);
};
const skybolt: SignShow = (l, s, a) => {
  if (a > 2.6) return;
  jar(a, 0.2, 0.35);
  const on = a < 0.42 ? (1 - a / 0.42) * (a > 0.13 && a < 0.18 ? 0.25 : 1) : 0;
  const foot: [number, number, number] = [s.x, s.y + 0.1, s.z];
  for (let k = 0; k < 3; k++) {
    const sky: [number, number, number] = [s.x + 6 * (dice(k + s.seed, 751) - 0.5), s.y + 44, s.z - 5];
    voltArc(sky, foot, l.time, s.seed + k * 7, k ? 2.2 : 5, on, VIOLET_BOLT);
  }
  for (let k = 0; k < 9 && on > 0; k++) {
    const turn = (k / 9) * TAU9 + s.seed;
    const r = s.size * (0.7 + 0.5 * dice(k + s.seed, 752));
    voltArc(
      foot,
      ground(s.x + Math.cos(turn) * r, s.z + Math.sin(turn) * r, 0.15),
      l.time,
      s.seed + k,
      0.9,
      on,
      VIOLET_BOLT,
    );
  }
  l.storm.glow(s.x, s.y + 1.6, s.z, 9, HUES.thunder, 1.2 * flash(a, 0.28));
  l.storm.ring(s.x, s.y, s.z, s.size, HUES.thunder, s.seed, a / 0.28);
  rends(l, s, 8, s.size * 1.05, HUES.thunder, a, 2.6);
  rubble(l, s, 22, 11, 0.6, a, 0);
  starburst(l, [s.x, s.y + 0.8, s.z], 44, 17, 0.55, HUES.thunder, a, s.seed, 1, 12);
  dustWave(l, s.x, s.z, s.size * 1.2, 12, a, s.seed, 1.3);
};
/** A mountain of ice leaves the spire's tip, climbs, turns over and comes down. */
const comet: SignShow = (l, s, a) => {
  if (a > COMET.falls + 0.35) return;
  const at = (t: number): number[] => {
    const u = span(t, 0, COMET.falls);
    const p = partWay(s.path, [s.x, s.y, s.z], u);
    // slow over the top, then it drops
    return [p[0], p[1] + 13 * Math.sin(Math.PI * u ** 0.75), p[2]];
  };
  const p = at(a);
  if (a < COMET.falls) {
    const q = at(a + 0.02);
    const grown = easedTo(a, 0, 0.3);
    const way = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    l.ice.put(
      'crag',
      [p[0] + way[0], p[1] + way[1], p[2] + way[2]],
      [-way[0], -way[1], -way[2]],
      a * 5,
      5.2 * grown,
      3 * grown,
      1.6,
      0,
    );
    for (let k = 0; k < 5; k++) {
      const turn = (k / 5) * TAU9 + a * 7;
      const r = 1.9 * grown;
      l.ice.put(
        'spire',
        [p[0] + Math.cos(turn) * r, p[1], p[2] + Math.sin(turn) * r],
        [-way[0], -way[1], -way[2]],
        turn,
        2.4 * grown,
        0.7,
        1.3,
        0,
      );
    }
    l.glint(p, 7 * grown, HUES.frost, 0.9);
  }
  streamer((u) => at(a - (1 - u) * 0.34), 16, 1.7, HUES.frost, 0.42 * (1 - span(a, COMET.falls, COMET.falls + 0.35)));
  for (let k = 0; k < 14; k++) {
    const age = (k / 14) * 0.5;
    const b = at(a - age);
    if (a > age) l.storm.dust(b[0], b[1], b[2], 1.6 + 4 * age, s.seed + k, 0.15 + age * 1.5, [0.4, 0.52, 0.64]);
  }
  // the ground it will meet freezes before it comes
  l.rime(s.x, s.z, s.size, easedTo(a, 0.1, COMET.falls), 0, s.seed);
};
/** Spires break out of the ground, ring after ring, stand and go to pieces. */
function thicket(l: Loom, { x, z, size, seed }: S, a: number): void {
  for (let k = 0; k < 34; k++) {
    const row = k < 1 ? 0 : k < 7 ? 1 : k < 18 ? 2 : 3;
    const [first, n] = [
      [0, 1],
      [1, 6],
      [7, 11],
      [18, 16],
    ][row];
    const turn = ((k - first) / n) * TAU9 + row * 0.7 + 0.3 * dice(k + seed, 761);
    const out = size * [0, 0.3, 0.6, 0.92][row];
    const wait = row * 0.06;
    const up = easedTo(a, wait, wait + 0.1) * (1 - easedTo(a, 1.75 + row * 0.05, 1.95 + row * 0.05));
    const tall = [7.5, 5.2, 3.7, 2.3][row] * (0.75 + 0.5 * dice(k + seed, 762)) * up;
    const lean = 0.1 + row * 0.24;
    const at = ground(x + Math.cos(turn) * out, z + Math.sin(turn) * out, -0.2);
    l.ice.put(
      row < 2 ? 'crag' : 'spire',
      at,
      [Math.cos(turn) * lean, 1, Math.sin(turn) * lean],
      k * 2.3,
      tall,
      row < 2 ? 2.6 : 1.9,
      0.45 + 2 * flash(a - wait, 0.5),
      0,
    );
  }
}
const glacier: SignShow = (l, s, a) => {
  if (a > 4) return;
  jar(a, 0.18, 0.35);
  const { x, y, z, size, seed } = s;
  l.rime(x, z, size * 1.15, 1, easedTo(a, 2.2, 4), seed);
  thicket(l, s, a);
  l.storm.glow(x, y + 2.4, z, 10, HUES.frost, flash(a, 0.3));
  l.storm.ring(x, y, z, size, HUES.frost, seed, a / 0.28);
  iceburst(l, [x, y + 1.5, z], 34, 15, 0.85, a, seed, 1.7);
  for (let k = 0; k < 8 && a > 1.75; k++) {
    const turn = (k / 8) * TAU9;
    iceburst(
      l,
      [x + Math.cos(turn) * size * 0.55, y + 1.8, z + Math.sin(turn) * size * 0.55],
      6,
      6,
      0.6,
      a - 1.78,
      seed + k * 9,
      1.2,
    );
  }
  for (let k = 0; k < 14; k++) {
    const turn = (k / 14) * TAU9;
    const out = size * 1.3 * (1 - Math.exp(-3 * a));
    l.storm.dust(
      x + Math.cos(turn) * out,
      y + 0.7 + a,
      z + Math.sin(turn) * out,
      3 + 2 * a,
      seed + k,
      a / 1.6,
      [0.42, 0.52, 0.62],
    );
  }
};
/** One slice of the fan: the ground glows where it was cut, then goes up from near to far. */
const scar: SignShow = (l, s, a) => {
  if (a > 2.4) return;
  const at = (d: number): [number, number] => [s.x + Math.sin(s.yaw) * d, s.z + Math.cos(s.yaw) * d];
  const heat = 1 - easedTo(a, 0.9, 2.4);
  for (let k = 0; k < 9; k++) {
    // it broke open in lengths, none quite in line with the last
    const d = 9 + k * 4.9 + dice(k + s.seed, 772) * 1.6;
    if (d > s.size) break;
    const [p, q] = [at(d), at(d + 2.6 + 2 * dice(k + s.seed, 773))];
    const off = dice(k + s.seed, 774) - 0.5;
    const end = [q[0] + Math.cos(s.yaw) * off * 2, q[1] - Math.sin(s.yaw) * off * 2];
    l.crack(p, end, 1.2, HUES.arcane, heat * 0.62, s.seed + k);
  }
  const b = a - BLADE.after;
  if (b < 0 || b > 0.9) return;
  jar(b, 0.05);
  for (let k = 0; k < 7; k++) {
    const age = b - k * 0.02;
    if (age <= 0) continue;
    const [x, z] = at(10 + k * 6.4 + 2 * dice(k + s.seed, 771));
    const y = groundY(x, z);
    const long = 5.5 * Math.sin(Math.PI * Math.min(1, age / 0.5) ** 0.4);
    if (age < 0.5) l.storm.jet(x, y, z, 0, 1, 0, long, 2.3, HUES.arcane, s.seed + k, age * 0.8);
    starburst(l, [x, y + 0.4, z], 6, 12, 0.5, HUES.arcane, age, s.seed + k, 0.8, 11);
    l.storm.dust(x, y + 0.6 + age, z, 2.6, s.seed + k, age / 0.88);
  }
};
/** The dome bursts: its panes fly outwards from where they stood, turning, and rain down. */
const backlash: SignShow = (l, s, a) => {
  if (a > 2) return;
  jar(a, 0.18, 0.35);
  const { x, y, z, size, seed } = s;
  const r = size * 0.83;
  for (let k = 0; k < 90; k++) {
    // spread evenly over the half ball
    const up = (k + 0.5) / 90;
    const flat = Math.sqrt(1 - up * up);
    const turn = k * 2.39996;
    const n = [Math.cos(turn) * flat, up, Math.sin(turn) * flat];
    const fast = 9 + 8 * dice(k + seed, 798);
    const out = r + (fast / 1.6) * (1 - Math.exp(-1.6 * a));
    const py = Math.max(groundY(x + n[0] * out, z + n[2] * out) + 0.15, y + n[1] * out - 7 * a * a);
    const spin = a * (3 + 6 * dice(k + seed, 799));
    const wide = (1.5 + 1.4 * dice(k + seed, 800)) * (1 - easedTo(a, 1.2, 2));
    const way = [Math.sin(spin) + n[2], Math.cos(spin), n[0] - Math.sin(spin)];
    l.ice.put('shard', [x + n[0] * out, py, z + n[2] * out], way, turn, wide, wide * 0.9, 0.8 + 2 * flash(a, 0.5), 0);
    if (k % 3 === 0) l.glint([x + n[0] * out, py, z + n[2] * out], 2.2, HUES.pale, 1.4 * flash(a, 0.6));
  }
  starburst(l, [x, y + 6, z], 70, 26, 0.6, HUES.frost, a, seed, 1.1, 8);
  dustWave(l, x, z, size * 1.1, 18, a, seed, 1.3);
};
export const SIEGE_SIGNS: Readonly<Record<string, SignShow>> = {
  breath,
  stormeye,
  skybolt,
  comet,
  glacier,
  scar,
  backlash,
};
