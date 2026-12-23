// Ten fingers round a piece of the battlefield: they break out along its long sides, dig in, prise it loose, throw it
// up whole, and it comes down the wrong way up. Drawn from the age of one omen.
import * as T from 'three/webgpu';
import { UPROOT } from '../data/calamity-emperor.ts';
import { dice } from '../fx/dice.ts';
import { throwRock } from '../fx/thrown.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import { groundY } from '../world/heights.ts';
import { ARENA, type Omen } from './arena.ts';
import { BONE, type Brood, CLOD } from './brood.ts';
import { ridgeShow } from './burrow-show.ts';
import type { Curl } from './finger-bones.ts';
import { preyNear } from './prey.ts';
import { pitFire } from './pyre-show.ts';
import { brokeAt, type OmenShow, spent } from './show-kit.ts';
import { THICK } from './turf-slab.ts';

const { heave: HEAVE, slam: SLAM, long: LONG, wide: WIDE, high: HIGH, crumbles: CRUMBLES } = UPROOT;
/** Seconds after the heave at which it begins to turn over. */
const HANGS = 0.6;
const TALL = 11;
const GONE = 8;
const clip = (u: number) => Math.min(1, Math.max(0, u));
const soft = (u: number) => clip(u) ** 2 * (3 - 2 * clip(u));

/** How far its root is sunk, in finger lengths, and its four bends, at a second of the move. */
const FINGERS: readonly (readonly [at: number, sink: number, ...Curl])[] = [
  [0, 1.05, 0, 0.05, 0.1, 0.1],
  [0.34, 0.42, -0.42, 0.1, 0.3, 0.3],
  [0.62, 0.45, 0.3, 0.62, 0.62, 0.5],
  [1.4, 0.4, 0.22, 0.66, 0.7, 0.6],
  [HEAVE, 0.44, 0.3, 0.66, 0.7, 0.6],
  [HEAVE + 0.16, 0.06, -0.06, 0.2, 0.86, 0.75],
  [HEAVE + HANGS, 0.05, -0.1, 0.22, 0.9, 0.8],
  [HEAVE + HANGS + 0.14, 0.12, -0.5, -0.1, 0.25, 0.3],
  [SLAM - 0.02, 0.3, 0.5, 0.5, 0.45, 0.35],
  [SLAM + 0.1, 0.36, 0.62, 0.55, 0.45, 0.35],
  [CRUMBLES, 0.36, 0.6, 0.55, 0.45, 0.35],
];
function fingerAt(t: number): readonly number[] {
  const i = FINGERS.findIndex(([at]) => at > t);
  if (i < 0) return FINGERS[FINGERS.length - 1];
  if (!i) return FINGERS[0];
  const [a, b] = [FINGERS[i - 1], FINGERS[i]];
  const u = soft((t - a[0]) / (b[0] - a[0]));
  return a.map((v, k) => v + (b[k] - v) * u);
}
/** What the slab does at `a`: its top's height, its roll and tip. */
function slabAt(a: number): { y: number; roll: number; tip: number } {
  const h = a - HEAVE;
  if (h < 0) {
    const pry = soft((a - 0.55) / 0.8);
    const quiver = pry * 0.012 * Math.sin(a * 71);
    return { y: 0.42 * pry, roll: 0.05 * pry + quiver, tip: -0.028 * pry + quiver * 0.4 };
  }
  const up = 1 - Math.exp(-h * 13);
  const fall = clip((h - HANGS - 0.04) / (SLAM - HEAVE - HANGS - 0.04));
  const turn = 0.12 * soft(h / HANGS) + (Math.PI - 0.12) * soft((h - HANGS + 0.08) / (SLAM - HEAVE - HANGS + 0.05));
  const down = clip((a - CRUMBLES - 0.4) / 2.6);
  return {
    y: (0.42 + (HIGH - 0.42) * up) * (1 - fall ** 2.8) + 0.25 * fall ** 9 - (THICK + 0.4) * down ** 1.5,
    roll: turn + 0.02 * Math.sin(h * 59) * (1 - fall) * (h < HANGS ? 1 : 0),
    tip: -0.05 * up * (1 - fall),
  };
}
interface Frame {
  f: readonly [number, number];
  l: readonly [number, number];
}
const frameOf = (yaw: number): Frame => ({
  f: [Math.sin(yaw), Math.cos(yaw)],
  l: [Math.cos(yaw), -Math.sin(yaw)],
});
/** World x, z of the point `ahead` and `left` of its middle. */
const spotOf = (o: Omen, { f, l }: Frame, ahead: number, left: number): [number, number] => [
  o.x + f[0] * ahead + l[0] * left,
  o.z + f[1] * ahead + l[1] * left,
];
/** Metres the slab lifts whoever stands at (x, z) at `now`. */
export function slabLift(x: number, z: number, now: number): number {
  let up = 0;
  for (const o of ARENA.omens) {
    const a = now - o.at;
    if (o.kind !== 'uproot' || o.cut !== undefined || a < 0.5 || a > HEAVE + HANGS) continue;
    const { f, l } = frameOf(o.yaw);
    const [dx, dz] = [x - o.x, z - o.z];
    if (Math.abs(dx * f[0] + dz * f[1]) > LONG || Math.abs(dx * l[0] + dz * l[1]) > WIDE) continue;
    up = Math.max(up, slabAt(a).y);
  }
  return up;
}

/** `a` seconds into the move, which was broken off `broke` seconds ago if that is not below 0. */
function fingers(s: Brood, o: Omen, a: number, broke: number): void {
  const frame = frameOf(o.yaw);
  const { f, l } = frame;
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1;
    const k = i >> 1;
    const j = o.seed + i;
    // the ones next to his hands come first; from the grip on they work as one
    const late = a < 0.6 ? k * 0.045 + 0.03 * dice(j, 1) : 0.02 * dice(j, 1);
    const [, sink, ...curl] = fingerAt(Math.max(0, a - late));
    const [x, z] = spotOf(o, frame, (k - 2) * 3.5 + dice(j, 2) - 0.5, side * (WIDE + 1.5));
    const fan = (k - 2) * 0.07;
    const up = [f[0] * fan, 1, f[1] * fan] as const;
    const into = [-l[0] * side, 0, -l[1] * side] as const;
    const loose = broke >= 0 ? broke : a - CRUMBLES - 0.12 * dice(j, 3);
    const root = [x, groundY(x, z) - sink * TALL, z] as const;
    if (loose < 2.6) s.fingers.finger(root, up, into, TALL / s.fingers.long, curl as unknown as Curl, loose);
    crustPlate(s.air, x, z, Math.atan2(l[1] * side, l[0] * side), a - late - 0.05, 2 + dice(j, 4), j, 1.4, 0);
    s.hurl(x, z, 0.5, a - late - 0.04, 3, 9, 1.1, j * 7);
    broken(s, x, z, a - late - 0.04, j);
  }
}
/** Earth that stands up where a finger comes through. */
function broken(s: Brood, x: number, z: number, b: number, j: number): void {
  if (b <= 0 || b > 1.1) return;
  for (let q = 0; q < 3; q++) {
    const y = groundY(x, z) + 0.6 + b * 2 * q;
    s.dust(x + (dice(j, q) - 0.5) * 2, y, z, 1.3 + b * 2, j + q, 0.05 + b * 0.8, CLOD);
  }
}
/** What is built there keeps the pillar of earth it stands on while the rest is in the air. */
function footings(s: Brood, o: Omen): void {
  for (const p of preyNear(o.x, o.z, LONG)) {
    if (p.kind !== 'wall') continue;
    const wide = 1.9 + p.r;
    s.air.relics.hill.put([p.x, groundY(p.x, p.z) - wide * 0.24, p.z], [0, 1, 0], p.x + p.z, wide, wide, 0);
  }
}
const at = new T.Vector3();
const axis = new T.Vector3();
/** Rock and old bones held in its underside: they go where it goes. */
function burden(s: Brood, o: Omen): void {
  const { matrixWorld: m } = s.slab.mesh;
  for (let i = 0; i < 40; i++) {
    const j = o.seed + i * 3;
    const u = (dice(j, 1) * 2 - 1) * 0.92;
    const v = ((i + 0.5) / 40) * 2 - 1;
    const edge = i % 3 === 0;
    if (edge) at.set(Math.sign(u) * (0.93 + 0.06 * dice(j, 2)) * WIDE, -0.7 - dice(j, 3), v * LONG * 0.95);
    else at.set(u * 0.8 * WIDE, -THICK * (0.72 + 0.3 * dice(j, 3)), v * LONG * 0.95);
    at.applyMatrix4(m);
    axis.set(dice(j, 4) - 0.5, -0.7, dice(j, 5) - 0.5).transformDirection(m);
    const way = [axis.x, axis.y, axis.z] as const;
    const long = 0.9 + 1.7 * dice(j, 6) ** 2;
    if (i % 4 === 1) s.fingers.shard([at.x, at.y, at.z], way, 1.1 + dice(j, 7), i % 3);
    else s.air.relics.hill.put([at.x, at.y, at.z], way, i, long, long * (0.7 + 0.4 * dice(j, 8)), 0);
  }
}
/** A point of the rim, metres ahead and left: 0..2 along the two long sides, 2..4 along the short ones. */
function rimAt(w: number): [number, number] {
  const side = Math.floor(w);
  const v = (w - side) * 2 - 1;
  const sign = side % 2 ? 1 : -1;
  return side < 2 ? [v * LONG, sign * WIDE] : [sign * LONG, v * WIDE];
}
/** Earth that pours off its edges while it is in the air. */
function pouring(s: Brood, o: Omen, h: number, y: number): void {
  if (h < 0 || h > 0.95) return;
  const frame = frameOf(o.yaw);
  for (let i = 0; i < 64; i++) {
    const j = o.seed + i * 5;
    const u = (h * (1.6 + dice(j, 1)) + dice(j, 2)) % 1;
    if (h - u / 2 < 0) continue;
    const [x, z] = spotOf(o, frame, ...rimAt((i % 4) + dice(j, 3)));
    const fall = y - 1 - (y + 0.5) * u * u;
    if (fall < 0) continue;
    if (i % 2) s.dust(x, groundY(x, z) + fall, z, 1 + u * 1.7, j, 0.12 + u * 0.7, CLOD);
    else {
      const size = 0.25 + 0.75 * dice(j, 4) ** 2;
      s.air.relics.block.put(
        [x, groundY(x, z) + fall, z],
        [Math.sin(u * 9 + i), Math.cos(u * 9), 0.3],
        i,
        size,
        size,
        0,
      );
    }
  }
}
/** It lands: white bone dust out of every side, crust thrown up all round, rock over the field. */
function slammed(s: Brood, o: Omen, b: number): void {
  if (b <= 0 || b > 3) return;
  camShake(0.15 * Math.exp(-b * 5.5));
  const frame = frameOf(o.yaw);
  const run = spent(b * 4.5);
  for (let i = 0; i < 88; i++) {
    const j = o.seed + i * 3;
    const [ahead, left] = rimAt((i / 88) * 4);
    const out = run * (4.5 + 3.5 * dice(j, 1));
    const long = Math.hypot(ahead / LONG, left / WIDE);
    const [x, z] = spotOf(o, frame, ahead + (ahead / LONG / long) * out, left + (left / WIDE / long) * out);
    const high = dice(j, 2) ** 2 * 4 * run;
    s.dust(x, groundY(x, z) + 0.7 + high + b * 0.9, z, 1.7 + b * 1.9, j, 0.12 + b * 0.62, i % 3 ? CLOD : BONE);
    if (i % 3) continue;
    const turn = Math.atan2(frame.f[1] * ahead + frame.l[1] * left, frame.f[0] * ahead + frame.l[0] * left);
    const [px, pz] = spotOf(o, frame, ahead * 1.13, left * 1.22);
    crustPlate(s.air, px, pz, turn, b - 0.03 * dice(j, 3), 1.9 + 1.6 * dice(j, 4), j, 1 + dice(j, 5), 0);
  }
  for (const k of [-1, 0, 1]) {
    const [x, z] = spotOf(o, frame, k * LONG * 0.7, 0);
    s.hurl(x, z, WIDE, b, 9, 14, 1.8, o.seed + k * 90);
  }
  s.air.fire.stand(o.x, o.z, 0);
  throwRock(s.air.fire, 0, 0, b, 40, 0.9, 17, o.seed, 0);
}
/** Metres the pit is open at `a`. */
function pitAt(a: number): number {
  const h = a - HEAVE;
  if (h < 0) return slabAt(a).y;
  return (0.42 + (THICK - 0.2) * clip(h * 7)) * (1 - clip((a - SLAM + 0.1) / 0.1));
}
function body(s: Brood, o: Omen, a: number, broke: number): number {
  const pose = slabAt(a);
  const fall = broke >= 0 ? Math.exp(-broke * 12) : 1;
  const y = pose.y * fall;
  const left = broke >= 0 ? 1 - broke / 2 : (GONE - a) / 2;
  s.slab.open(o.x, o.z, o.yaw, broke >= 0 ? y : pitAt(a), soft(a / 0.5), clip(left));
  if (a > 0.5 && broke < 1 && y > -THICK) {
    s.slab.pose(o.x, groundY(o.x, o.z) + y + 0.02, o.z, o.yaw, pose.roll * fall, pose.tip * fall);
    if (a > HEAVE) burden(s, o);
    if (a > HEAVE && a < SLAM) footings(s, o);
  }
  return y;
}
export const uprootShow: OmenShow = (s, o, now) => {
  const broke = brokeAt(o, now);
  const a = broke >= 0 ? now - broke : now;
  if (now > GONE) return;
  const y = body(s, o, a, broke);
  if (broke < 3) fingers(s, o, a, broke);
  const frame = frameOf(o.yaw);
  for (const side of [-1, 1]) {
    const [x, z] = spotOf({ ...o, x: o.path[0], z: o.path[1] }, frame, 4.5, side * 3.6);
    ridgeShow(s, { ...o, x, z, size: 0.3, path: spotOf(o, frame, -LONG, side * (WIDE + 1.2)) }, now);
  }
  if (broke >= 0) return;
  const h = a - HEAVE;
  if (h < 0) camShake(0.018 * soft((a - 0.5) / 0.9));
  else camShake(0.1 * Math.exp(-h * 9) + (h < HANGS ? 0.008 : 0));
  pouring(s, o, h, y);
  slammed(s, o, a - SLAM);
  pitFire(s, o, a);
};
