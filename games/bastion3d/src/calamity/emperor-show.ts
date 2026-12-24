// The bone emperor's lesser moves in the world: chiselled holes, grooves raked home, a fist out of the ground, the clap
// that throws bone dust, and the marks he leaves on whom he has struck.
import { CAGE, CLAP, RAKE, TOLL } from '../data/calamity-emperor.ts';
import { dice } from '../fx/dice.ts';
import { throwRock } from '../fx/thrown.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import type { Omen } from './arena.ts';
import { BONE, type Brood, CLOD } from './brood.ts';
import { ridgeShow } from './burrow-show.ts';
import type { Curl } from './finger-bones.ts';
import { floorY } from './lens.ts';
import { TOLLS } from './marks.ts';
import { preyOf } from './prey.ts';
import { cageFire, decreeLane, knellFire, prickFire, rakeFire } from './pyre-show.ts';
import { brokeAt, dustWall, type OmenShow, plates, spent, TAU } from './show-kit.ts';

const clip = (u: number) => Math.min(1, Math.max(0, u));
/** Splinters of bone thrown from (x, y, z). */
function splinters(s: Brood, o: Omen, a: number, n: number, speed: number, long: number): void {
  if (a <= 0 || a > 1.5) return;
  for (let i = 0; i < n; i++) {
    const j = o.seed + i * 7;
    const turn = ((i + dice(j, 1)) / n) * TAU;
    const v = speed * (0.4 + 0.6 * dice(j, 2));
    const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
    const y = o.y + (3 + speed * 0.8 * dice(j, 3)) * a - 9 * a * a;
    const [x, z] = [o.x + dx * v * a, o.z + dz * v * a];
    if (y < floorY(x, z) - 0.2) continue;
    const spin = a * (6 + 9 * dice(j, 4)) + i;
    s.fingers.shard(
      [x, y, z],
      [dx * Math.cos(spin), Math.sin(spin), dz * Math.cos(spin)],
      long * (0.5 + 0.6 * dice(j, 5)),
      i % 4,
    );
  }
}
export const prickShow: OmenShow = (s, o, a) => {
  camShake(0.04 * o.size * Math.exp(-a * 13));
  s.hole(o.x, o.y, o.z, 0.75 * o.size, o.seed, a / 5);
  plates(s, o.x, o.z, 1.2 * o.size, a, 8, 1.35 * o.size, o.seed);
  s.hurl(o.x, o.z, 0.4, a, 7, 8, 0.8, o.seed);
  dustWall(s, o.x, o.z, 0.7, 2.4 * o.size, a, 14, 0.9, o.seed);
  s.air.fire.stand(o.x, o.z, 0);
  throwRock(s.air.fire, 0, 0, a, 14, 0.4, 8, o.seed, 0);
  prickFire(s, o, a);
  if (o.size > 1) decreeLane(s, o, a);
};
export const tollShow: OmenShow = (s, o, a) => {
  camShake(0.05 * Math.exp(-a * 11));
  splinters(s, { ...o, y: o.y + 1.4 }, a, 16, 9, 0.95);
  if (a > 1.2) return;
  for (let i = 0; i < 20; i++) {
    const j = o.seed + i * 3;
    const turn = (i / 20) * TAU;
    const r = 3 * spent(a * 7) * (0.5 + 0.6 * dice(j, 1));
    const y = o.y + 1.3 + 2.4 * spent(a * 5) * dice(j, 2);
    s.dust(o.x + Math.sin(turn) * r, y, o.z + Math.cos(turn) * r, 0.9 + a * 1.9, j, 0.03 + a * 0.75, BONE);
  }
};
/** Five claws come home: the ground stands up before them and is thrown at him. */
export const rakeShow: OmenShow = (s, o, a) => {
  camShake((a < 0.36 ? 0.035 : 0.035 * Math.exp(-(a - 0.36) * 9)) * 1);
  const [f, l] = [
    [Math.sin(o.yaw), Math.cos(o.yaw)],
    [Math.cos(o.yaw), -Math.sin(o.yaw)],
  ];
  rakeFire(s, o, a);
  const long = RAKE.far - RAKE.near;
  const mid = (RAKE.far + RAKE.near) / 2;
  s.grooves.lay(o.x + f[0] * mid, o.y + 0.07, o.z + f[1] * mid, long * 1.08, Math.PI - o.yaw, o.seed, a / 6.5);
  for (let i = 0; i < 50; i++) {
    const j = o.seed + i * 3;
    const u = (Math.floor(i / 5) + dice(j, 1) * 0.7) / 10;
    const b = a - 0.34 * u ** 0.8;
    if (b <= 0 || b > 1.9) continue;
    const far = RAKE.far - long * u;
    const side = ((i % 5) - 2) * 1.12;
    // what is torn out follows the hand for a moment
    const dragged = 2.2 * spent(b * 6);
    const [x, z] = [o.x + f[0] * (far - dragged) + l[0] * side, o.z + f[1] * (far - dragged) + l[1] * side];
    crustPlate(s.air, x, z, Math.atan2(-f[1], -f[0]) + (dice(j, 2) - 0.5), b, 0.9 + 1.2 * dice(j, 3), j, 0.25, 0);
    if (b < 1.4) s.dust(x, floorY(x, z) + 0.4 + b * 1.4, z, 1.1 + b * 2, j, 0.05 + b * 0.66, i % 4 ? CLOD : BONE);
  }
  for (let i = 0; i < 26; i++) {
    const j = o.seed + 300 + i * 3;
    const b = a - 0.3 * dice(j, 1);
    const from = RAKE.far - long * dice(j, 1);
    const lift = 5 + 6 * dice(j, 2);
    const y = lift * b - 10 * b * b;
    if (b <= 0 || y < -0.3) continue;
    const [r, side] = [from - (7 + 7 * dice(j, 3)) * b, (dice(j, 4) - 0.5) * 5];
    const [x, z] = [o.x + f[0] * r + l[0] * side, o.z + f[1] * r + l[1] * side];
    const size = 0.35 + 1.1 * dice(j, 5) ** 2;
    s.air.relics.block.put(
      [x, floorY(x, z) + y, z],
      [Math.sin(b * 8 + i), Math.cos(b * 8), 0.4],
      i,
      size,
      size * 0.8,
      0,
    );
  }
};

const OPEN: Curl = [-0.5, 0.15, 0.3, 0.3];
const SHUT: Curl = [0.42, 0.62, 0.62, 0.45];
/** The gap he leaves for whoever is quick lies on the far side, between the thumb and the little finger. */
const ROOTS = [-2.35, -1.2, 0, 1.2, 2.35] as const;
export const cageShow: OmenShow = (s, o, now) => {
  const broke = brokeAt(o, now);
  const a = broke >= 0 ? now - broke : now;
  ridgeShow(s, { ...o, x: o.path[0], z: o.path[1], size: 0.32, path: [o.x, o.z] }, now);
  for (const i of ROOTS.keys()) cageFinger(s, o, i, a, broke);
  if (a > 0.15 && a < CAGE.shuts) camShake(0.012);
  if (broke >= 0) return;
  clench(s, o, a - CAGE.shuts);
  cageFire(s, o, a);
  splinters(s, { ...o, y: o.y + 4 }, a - CAGE.lasts, 22, 17, 1.7);
};
/**
 * Finger `i` of the fist, `a` seconds into the move, which was broken off `broke` seconds ago if that is not below 0.
 */
function cageFinger(s: Brood, o: Omen, i: number, a: number, broke: number): void {
  const now = a + Math.max(0, broke);
  const tall = 13;
  const shut = clip((a - CAGE.shuts + 0.13) / 0.13) ** 3;
  const strain = a < CAGE.lasts ? shut * 0.02 * Math.sin(now * 63) : 0;
  const j = o.seed + i * 11;
  const turn = o.yaw + Math.PI + ROOTS[i];
  const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
  const [x, z] = [o.x + dx * (o.size + 0.9), o.z + dz * (o.size + 0.9)];
  const late = 0.16 + 0.07 * i;
  const g = 1 - Math.exp(-Math.max(0, a - late) * 9);
  const curl = OPEN.map((c, k) => c + (SHUT[k] - c) * shut + strain) as unknown as Curl;
  const loose = broke >= 0 ? broke : a - CAGE.lasts - i * 0.015;
  const root = [x, floorY(x, z) - tall * (1.05 - 0.93 * g), z] as const;
  if (a > late && loose < 2.6) s.fingers.finger(root, [0, 1, 0], [-dx, 0, -dz], tall / s.fingers.long, curl, loose);
  const b = now - late;
  for (const k of [-1, 1]) crustPlate(s.air, x + dz * k, z - dx * k, Math.PI / 2 - turn, b, 2.1, j + k, 1.6, 0);
  s.hurl(x, z, 0.4, b, 4, 10, 1.1, j);
  dustWall(s, x, z, 0.5, 2.6, b, 5, 0.7, j);
}
function clench(s: Brood, o: Omen, b: number): void {
  if (b <= 0 || b > 1.8) return;
  camShake(0.07 * Math.exp(-b * 8));
  splinters(s, { ...o, y: o.y + 3 }, b, 12, 10, 1.2);
  dustWall(s, o.x, o.z, 4, 5, b, 20, 0.9, o.seed);
  plates(s, o.x, o.z, 2.6, b, 12, 1.7, o.seed + 60);
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * TAU;
    const r = 1.4 + 1.6 * spent(b * 5);
    s.dust(
      o.x + Math.sin(turn) * r,
      o.y + 2.5 + 3 * spent(b * 4) * dice(i, 1),
      o.z + Math.cos(turn) * r,
      1.2 + b * 2.4,
      i,
      0.04 + b * 0.6,
      BONE,
    );
  }
}
type Way = readonly number[];
/** Dust pressed out from between his palms: thin across, tall and long, the shape of the gap between two hands. */
function clapDust(s: Brood, o: Omen, a: number, [cx, cz]: Way, f: Way, l: Way): void {
  if (a > 1.6) return;
  const run = spent(a * 6);
  for (let i = 0; i < 74; i++) {
    const j = o.seed + i * 3;
    const v = ((i + 0.5) / 74) * 2 - 1;
    const [out, w] = [8.5 * (dice(j, 1) - 0.42) * run, (dice(j, 2) - 0.5) * (0.4 + 2.2 * a)];
    const y = 5.4 + v * (2 + 4.6 * run) - 1.6 * a;
    const [x, z] = [cx + f[0] * out + l[0] * w, cz + f[1] * out + l[1] * w];
    if (y > 0.2) s.dust(x, o.y + y, z, 1.2 + a * 2.4, j, 0.13 + a * 0.52, BONE);
  }
}
/** The clap: a blade of bone dust up and down from between his palms, and a wall of it down the field. */
export const knellShow: OmenShow = (s, o, a) => {
  camShake(0.095 * Math.exp(-a * 8));
  const [f, l] = [
    [Math.sin(o.yaw), Math.cos(o.yaw)],
    [Math.cos(o.yaw), -Math.sin(o.yaw)],
  ];
  const [cx, cz] = [o.x + f[0] * 10.8, o.z + f[1] * 10.8];
  clapDust(s, o, a, [cx, cz], f, l);
  knellFire(s, o, [cx, cz], a);
  for (let i = 0; i < 40; i++) {
    const j = o.seed + 500 + i * 3;
    const side = i % 2 ? 1 : -1;
    const b = a - 0.012 * (i >> 1);
    if (b <= 0 || b > 1.9) continue;
    const ahead = CLAP.from + ((CLAP.to - CLAP.from) * (i >> 1)) / 20;
    const off = side * (0.4 + (CLAP.half + 1.6) * spent(b * 6));
    const [x, z] = [o.x + f[0] * ahead + l[0] * off, o.z + f[1] * ahead + l[1] * off];
    s.dust(x, floorY(x, z) + 0.6 + b * 1.2, z, 1.7 + b * 2.4, j, 0.13 + b * 0.43, i % 3 ? BONE : CLOD);
    if (i % 4 < 2) crustPlate(s.air, x, z, Math.atan2(l[1] * side, l[0] * side), b, 1.4 + dice(j, 1), j, 0.7, 0);
  }
  splinters(s, { ...o, x: cx, z: cz, y: o.y + 5 }, a, 14, 13, 1.1);
  s.hurl(cx, cz, 1, a, 12, 11, 1.2, o.seed);
};
export const gripShow: OmenShow = (s, o, a) => {
  camShake(0.05 * Math.exp(-a * 10));
  if (a > 1.3) return;
  for (let i = 0; i < 16; i++) {
    const j = o.seed + i * 3;
    const y = o.y + (dice(j, 1) - 0.3) * 3 - 6 * a * a;
    const [w, out] = [(dice(j, 2) - 0.5) * 4, 0.6 + 2.4 * spent(a * 4) * dice(j, 3)];
    const [x, z] = [
      o.x + Math.sin(o.yaw) * out + Math.cos(o.yaw) * w,
      o.z + Math.cos(o.yaw) * out - Math.sin(o.yaw) * w,
    ];
    if (y < 0.1) continue;
    if (i % 2) s.dust(x, y, z, 0.9 + a * 2, j, 0.05 + a * 0.7, CLOD);
    else
      s.air.relics.block.put([x, y, z], [Math.sin(a * 7 + i), Math.cos(a * 7), 0.2], i, 0.5 + 0.7 * dice(j, 4), 0.6, 0);
  }
};
/** A hand takes the weight. */
export const treadShow: OmenShow = (s, o, a) => {
  camShake(0.024 * o.size * Math.exp(-a * 12));
  dustWall(s, o.x, o.z, 1.1 * o.size, 2.1 * o.size, a, 12, 0.8 + 0.5 * o.size, o.seed);
  if (o.size < 1) return;
  plates(s, o.x, o.z, 2 * o.size, a, 10, 1.4 * o.size, o.seed);
  s.hurl(o.x, o.z, 1, a, 8, 9, 1, o.seed);
};
/** Whoever has been struck carries as many claws in the ground round him; a full count trembles. */
export function drawMarks(s: Brood, now: number): void {
  for (const { key, n, at } of TOLLS.all()) {
    const p = preyOf(key);
    if (!p) continue;
    const { x, z } = p;
    const age = now - at;
    const sunk = clip((age - TOLL.lasts + 0.6) / 0.6);
    for (let k = 0; k < n; k++) {
      const turn = 0.6 + (k * TAU) / TOLL.full;
      const r = p.r + 0.55;
      const shiver = n === TOLL.full ? 0.08 * Math.sin(now * 43 + k) : 0;
      const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
      const root = [x + dx * r, floorY(x, z) + 1.75 - sunk * 2, z + dz * r] as const;
      s.fingers.shard(root, [-dx * 0.35 + shiver, -1, -dz * 0.35], p.kind === 'wall' ? 2.3 : 1.9);
    }
  }
}
