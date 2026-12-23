// The matriarch's lesser moves in the world: bites that gushOf, a tail that peels the ground, bile, her breath, and the
// holes and furrows she leaves.
import { SIPHON, SPIT, SWEEP } from '../data/calamity-matriarch.ts';
import { dice } from '../fx/dice.ts';
import { throwRock } from '../fx/thrown.ts';
import { camShake } from '../render/camera.ts';
import { crustPlate } from '../sky/slab.ts';
import { groundY } from '../world/heights.ts';
import { ARENA, type Omen, type OmenKind } from './arena.ts';
import { type Brood, CLOD, FUME, OFFAL } from './brood.ts';
import { breachShow, fallShow, plungeShow, ridgeShow } from './burrow-show.ts';
import { drawJaws } from './jaws-show.ts';
import { dustWall, gushOf, type OmenShow, plates, spent, TAU } from './show-kit.ts';

const chomp: OmenShow = (s, o, a) => {
  camShake(0.045 * o.size * Math.exp(-a * 11));
  gushOf(s.gore, o, a, 34, 11 * o.size, 1.5, 0.6);
  gushOf(s.bile, { ...o, seed: o.seed + 50 }, a, 9, 6, 2.6, 0.3);
  dustWall(s, o.x, o.z, 1.2, 3.6, a, 18, 1.1, o.seed);
  plates(s, o.x, o.z, 2.5, a, 11, 1.8, o.seed);
  s.hurl(o.x, o.z, 1, a, 9, 8, 1, o.seed);
  for (let i = 0; i < 7; i++) {
    const turn = dice(o.seed + i, 7) * TAU;
    s.dust(
      o.x + Math.sin(turn) * a * 5,
      o.y + a * 2,
      o.z + Math.cos(turn) * a * 5,
      0.8 + a * 3,
      o.seed + i,
      0.1 + a * 1.5,
      OFFAL,
    );
  }
};
/** The tail comes round from her right to her left: the ground peels up under it as it passes. */
const lash: OmenShow = (s, o, a) => {
  camShake(0.03 * Math.exp(-a * 8));
  const n = 30;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const b = a - (u - 0.45) * 0.2;
    if (b <= 0 || b > 1.6) continue;
    const j = o.seed + i;
    const turn = o.yaw + Math.PI + (u - 0.5) * 3.5;
    const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
    for (const k of [0, 1]) {
      const r = SWEEP.r * (0.6 + 0.3 * k) + 3.4 * spent(b * 5) * (0.5 + dice(j, k));
      const [x, z] = [o.x + dx * r, o.z + dz * r];
      s.dust(x, groundY(x, z) + 0.5 + b * (0.8 + k), z, 1.3 + b * 2.5, j + k * 40, 0.05 + b * 0.62, CLOD);
    }
    if (i % 5 === 0) s.hurl(o.x + dx * SWEEP.r * 0.7, o.z + dz * SWEEP.r * 0.7, 0.5, b, 3, 10, 1.3, j);
    if (i % 2) continue;
    const r = SWEEP.r * (0.72 + 0.2 * dice(j, 5));
    crustPlate(s.air, o.x + dx * r, o.z + dz * r, Math.PI / 2 - turn, b, 1.8 + 1.6 * dice(j, 6), j, 0.6, 0);
    if (i % 6) continue;
    s.air.fire.stand(o.x + dx * r, o.z + dz * r, 0);
    throwRock(s.air.fire, 0, 0, b, 5, 0.42, 9, j, 0);
  }
};
/** Bead `i` of a mouthful on its way: a clot in front, strings and drops behind. */
function bead(s: Brood, o: Omen, u: number, i: number): void {
  const j = o.seed + i;
  const [tx, ty, tz] = o.path;
  const v = u - (i < 7 ? 0.012 * i : 0.05 + i * 0.012) * (0.7 + 0.6 * dice(j, 3));
  if (v < 0 || v > 1) return;
  const lob = 10.4 * v * (1 - v);
  const w = (dice(j, 1) - 0.5) * Math.min(i, 1) * (1.5 + i * 0.02);
  const [x, y, z] = [o.x + (tx - o.x) * v, o.y + (ty - o.y) * v + lob, o.z + (tz - o.z) * v];
  const vy = (ty - o.y + 10.4 * (1 - 2 * v)) / o.size;
  const clot = i < 7 ? 1.35 : 0.85 - i * 0.014;
  const size = i ? clot * (0.45 + 0.6 * dice(j, 2)) : 1.6;
  const hop = (dice(j, 4) - 0.5) * 1.1;
  s.bile.gob(x + w, y + hop, z - w, (tx - o.x) * 0.5, vy * 0.45, (tz - o.z) * 0.5, size, 1 - i * 0.03);
  if (i % 4 === 2) s.dust(x, y, z, 0.9 + i * 0.12, j, 0.25 + i * 0.05, FUME);
}
const glob: OmenShow = (s, o, a) => {
  const u = a / o.size;
  for (let i = 0; i < 34 && u < 1.5; i++) bead(s, o, u, i);
  gushOf(s.bile, o, a, 8, 7, 0.4, 0.3);
};
const pool: OmenShow = (s, o, a) => {
  const life = SPIT.lasts + 0.9;
  s.pool(o.x, o.y, o.z, o.size, o.seed, a / life);
  if (a < 0.9) {
    const crown = { x: o.x, z: o.z, yaw: 0, age: a, rise: 0.09, hang: 0.05, fall: 0.34, run: 0, seed: o.seed };
    s.bile.curtain({ ...crown, rx: 1.3, rz: 1.3, high: 3.6, out: 2.4 });
    gushOf(s.bile, { ...o, yaw: 0 }, a, 24, 9, Math.PI, 0.8);
  }
  if (a > life - 0.6) return;
  for (let i = 0; i < 6; i++) {
    const j = o.seed + i * 9;
    const u = (a * (0.45 + 0.3 * dice(j, 1)) + dice(j, 2)) % 1;
    const turn = dice(j, 3) * TAU;
    const r = o.size * 0.75 * dice(j, 4);
    s.dust(
      o.x + Math.sin(turn) * r,
      o.y + 0.3 + u * 2.6,
      o.z + Math.cos(turn) * r,
      0.6 + u * 1.5,
      j,
      0.2 + u * 0.75,
      FUME,
    );
  }
};
/** Air, dust and pebbles torn off the ground into her mouth, a gulp at a time. */
const draught: OmenShow = (s, o, a) => {
  const stop = o.cut === undefined ? 2.15 : o.cut - o.at;
  if (a > stop + 0.25) return;
  const [dx, dz] = [Math.sin(o.yaw), Math.cos(o.yaw)];
  const [mx, my, mz] = [o.x + dx * 7.4, 4, o.z + dz * 7.4];
  const gulp = 0.6 + 0.4 * Math.sin(((a - 0.1) / 0.4) * TAU);
  camShake(0.012 * gulp);
  for (let i = 0; i < 125; i++) {
    const j = o.seed + i * 3;
    const pace = 1 + 0.6 * dice(j, 1);
    const u = (a * pace + dice(j, 2)) % 1;
    // begun before the breath stopped
    if (a - u / pace > stop) continue;
    const turn = o.yaw + (dice(j, 3) - 0.5) * 2.1 * SIPHON.fan;
    const far = SIPHON.reach * (0.55 + 0.55 * dice(j, 4));
    const w = u ** 2.2;
    const curl = Math.sin(u * 5 + i) * 0.7 * (1 - w);
    const [sx, sz] = [o.x + dx * 3 + Math.sin(turn) * far, o.z + dz * 3 + Math.cos(turn) * far];
    const x = sx + (mx - sx) * w + dz * curl;
    const z = sz + (mz - sz) * w - dx * curl;
    const y = groundY(sx, sz) * (1 - w) + 0.25 + (my - 0.25) * w ** 1.4 + 0.5 * Math.sin(Math.PI * u);
    if (i % 5) s.dust(x, y, z, (2 - 1.3 * w) * (0.7 + 0.5 * dice(j, 5)), j, 0.16 + 0.5 * u, CLOD);
    else {
      const size = 0.35 + 0.9 * dice(j, 6) ** 2;
      const spin = u * 11 + i;
      s.air.relics.block.put(
        [x, y, z],
        [Math.sin(spin), Math.cos(spin), 0],
        i,
        size * (1 - 0.5 * w),
        size * 0.8 * (1 - 0.5 * w),
        0,
      );
    }
  }
};
const rage: OmenShow = (s, o, a) => {
  camShake(0.03 * (a < 0.9 ? 1 : 0));
  const [x, z] = [o.x + Math.sin(o.yaw) * 3, o.z + Math.cos(o.yaw) * 3];
  // three beats of the scream, each cracks the ground further out
  for (const k of [0, 1, 2]) {
    const b = a - k * 0.22;
    dustWall(s, x, z, 2 + k * 1.5, 7, b, 26, 1.7, o.seed + k * 100);
    plates(s, x, z, 3.6 + k * 2.3, b, 13 + k * 4, 2.2 - k * 0.4, o.seed + k * 70);
    s.hurl(x, z, 3 + k * 2, b, 8, 8, 1.1, o.seed + k * 40);
  }
  gushOf(s.gore, { ...o, y: 8, x: o.x + Math.sin(o.yaw) * 4, z: o.z + Math.cos(o.yaw) * 4 }, a, 40, 13, 2.4, 0.65);
};
const none: OmenShow = () => {};
const SHOWS: Record<OmenKind, OmenShow> = {
  hit: none,
  thud: none,
  jaws: (s, o) => drawJaws(s, o, ARENA.time),
  chomp,
  lash,
  glob,
  pool,
  draught,
  plunge: plungeShow,
  ridge: ridgeShow,
  breach: breachShow,
  fall: fallShow,
  rage,
};
export function drawOmens(s: Brood, lag: number): void {
  for (const o of ARENA.omens) {
    const a = ARENA.time - lag - o.at;
    if (a > 0) SHOWS[o.kind](s, o, a);
  }
}
