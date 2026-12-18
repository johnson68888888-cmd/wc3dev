// Zombie movement: separation from neighbours (sleepers shoved aside), then sliding integration against blocked
// cells. Hot path (per zombie per step): see the boxing notes inline.
import { TAU } from '@wc3dev/core';
import { ZOMBIE, type ZombieType, ZT, ZTYPE } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { blockedCell, HALF, SLIDE_SIDE } from '../world/grid.ts';
import { Z, ZSTATE, zGather, zHitD2, zHits } from './zombies.ts';

// module constants for the per-zombie loops (docs/rules/performance.md: property loads cost ~3 % of a step)
const { idle: IDLE, move: MOVE } = ANIM;
const { dormant: DORMANT, dying: DYING } = ZSTATE;
const { boss: BOSS } = ZTYPE;

// separation push from separate(): a typed array, as a double stored in an object field may allocate (Node 27)
const SEP = new Float64Array(2);
/** Largest small-zombie radius: every overlap with them lies within rad + SEP_R. The boss is left out (a wider
 *  query for every zombie would cost); it shoves small zombies aside itself (boss.ts walk). */
const SEP_R = Math.max(ZT[ZTYPE.walker].rad, ZT[ZTYPE.runner].rad, ZT[ZTYPE.fat].rad);
/** Sums the push out of every overlapping living zombie; the boss pushes twice as hard. Sleepers in the way are
 *  shoved aside instead (they never move themselves: a sleeping group on a passage would wall the horde off). */
// takes the index and def, not x / z / rad: doubles passed to a call that is not inlined are boxed (heap numbers)
function separate(i: number, T: ZombieType): void {
  const x = Z.x[i];
  const z = Z.z[i];
  const rad = T.rad;
  SEP[0] = 0;
  SEP[1] = 0;
  const n = zGather(x, z, rad + SEP_R);
  for (let k = 0; k < n; k++) addPush(i, k);
}
// Isolate each overlap from loop-carried doubles. The combined loop boxed about 27 KB per siege step.
function addPush(i: number, k: number): void {
  const j = zHits()[k];
  if (j === i || Z.state[j] === DYING) return;
  const rr = ZT[Z.type[i]].rad + ZT[Z.type[j]].rad;
  const d2 = zHitD2()[k];
  if (d2 >= rr * rr) return;
  const d = Math.sqrt(d2) + 1e-4;
  const x = Z.x[i];
  const z = Z.z[i];
  if (Z.state[j] === DORMANT && shoveSleeper(j, x, z, (rr - d) / d)) return;
  const push = ((rr - d) / d) * (Z.type[j] === BOSS ? 1 : 0.5);
  SEP[0] += (x - Z.x[j]) * push;
  SEP[1] += (z - Z.z[j]) * push;
}

/** Moves sleeper j out by `s` × its offset from (x, z) unless that lands on a blocked cell; whether it moved. */
function shoveSleeper(j: number, x: number, z: number, s: number): boolean {
  const nx = Z.x[j] + (Z.x[j] - x) * s;
  const nz = Z.z[j] + (Z.z[j] - z) * s;
  if (blockedCell(Math.floor(nx + HALF), Math.floor(nz + HALF))) return false;
  Z.x[j] = nx;
  Z.z[j] = nz;
  return true;
}

/** Position-based separation, then integration with sliding collision against blocked cells. */
export function zombieMove(i: number, dt: number, T: ZombieType): void {
  const x = Z.x[i];
  const z = Z.z[i];
  separate(i, T);
  const px = SEP[0];
  const pz = SEP[1];
  const pmax = ZOMBIE.pushSpeed * dt + ZOMBIE.pushMin;
  // min(1, pmax / |p|) is 1 for |p| = 0 (pmax / 0 = Infinity); no branch, so no number phi for V8 to box
  const k = Math.min(1, pmax / Math.sqrt(px * px + pz * pz));
  const mx = Z.vx[i] * dt + px * k;
  const mz = Z.vz[i] * dt + pz * k;
  // grid slideBody, inlined by hand: a call here kept V8 from inlining move into the per-zombie loop, which then
  // boxed doubles (36-220 KB per siege step; scripts/sim-alloc.ts). The probes pass whole cell coordinates (small
  // integers, never boxed) to blockedCell, and the axes that move are written straight to Z (no reassigned number
  // locals), so even a move V8 leaves out of line or in its mid tier allocates nothing.
  const rad = T.rad * +(Z.jam[i] <= ZOMBIE.squeezeAfter);
  const side = rad * SLIDE_SIDE;
  const h = HALF;
  const ex = Math.floor(x + mx + Math.sign(mx) * rad + h) | 0;
  const xFree = !(blockedCell(ex, Math.floor(z + side + h) | 0) || blockedCell(ex, Math.floor(z - side + h) | 0));
  Z.x[i] = xFree ? x + mx : x;
  const ez = Math.floor(z + mz + Math.sign(mz) * rad + h) | 0;
  const cx = Z.x[i];
  const zFree = !(blockedCell(Math.floor(cx + side + h) | 0, ez) || blockedCell(Math.floor(cx - side + h) | 0, ez));
  Z.z[i] = zFree ? z + mz : z;
  // jammed (ZOMBIE.squeezeAfter): probe the centre only for squeezeFor s of free walking
  const sq = ZOMBIE.squeezeAfter;
  if (!(xFree && zFree)) Z.jam[i] = Z.jam[i] + dt > sq ? sq + ZOMBIE.squeezeFor : Z.jam[i] + dt;
  else Z.jam[i] = Z.jam[i] > sq ? Z.jam[i] - dt : 0;
  const ix = Math.floor(Z.x[i] + h) | 0;
  if (blockedCell(ix, Math.floor(Z.z[i] + h) | 0) && !blockedCell(Math.floor(x + h) | 0, Math.floor(z + h) | 0)) {
    Z.x[i] = x; // a building was placed on us: step out
    Z.z[i] = z;
  }
  const dx = Z.x[i] - x;
  const dz = Z.z[i] - z;
  if (Z.mode[i] === MOVE) Z.ph[i] += (Math.sqrt(dx * dx + dz * dz) * TAU) / T.stride;
  else if (Z.mode[i] === IDLE) Z.mt[i] += dt;
}
