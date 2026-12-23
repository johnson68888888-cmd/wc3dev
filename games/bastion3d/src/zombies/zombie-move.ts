// Zombie movement: separation from neighbours (sleepers shoved aside), then sliding integration against blocked
// cells. Hot path (per zombie per step): see the boxing notes inline.

import { TAU } from '@wc3dev/core';
import { hostType } from '../data/legion.ts';
import { ZOMBIE, type ZombieType, ZTYPE } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { lateSweep } from '../sim/final-sweep.ts';
import { G } from '../sim/game-state.ts';
import { hordeBlocked as blockedCell, HALF, SLIDE_SIDE } from '../world/grid.ts';
import { crowd, crowdRows, roomOf, SEP_R } from './crowd.ts';
import { holdLine } from './stand.ts';
import { Z, ZSTATE, zGather, zHitD2, zHits } from './zombies.ts';

// module constants for the per-zombie loops (docs/rules/performance.md: property loads cost ~3 % of a step)
const { idle: IDLE, move: MOVE } = ANIM;
const { dormant: DORMANT, dying: DYING } = ZSTATE;
const { boss: BOSS } = ZTYPE;

// separation push from separate(): a typed array, as a double stored in an object field may allocate (Node 27)
const SEP = new Float64Array(2);
/** Depth of the overlap at hand when it is measured here, not by the crowd kernel. */
const DEPTH = new Float64Array(1);
/** Sums the push out of every overlapping living zombie; the boss pushes twice as hard. Sleepers in the way are
 *  shoved aside instead (they never move themselves: a sleeping group on a passage would wall the horde off). */
// takes the index and def, not x / z / rad: doubles passed to a call that is not inlined are boxed (heap numbers)
function separate(i: number): void {
  SEP[0] = 0;
  SEP[1] = 0;
  if (closingGap(i)) return;
  neighbours(i);
  if (Z.tgt[i] >= 0) holdLine(i, SEP);
}
function neighbours(i: number): void {
  if (crowd.qx[i] === Z.x[i] && crowd.qz[i] === Z.z[i] && Z.n === crowdRows) {
    const { hits, depth } = crowd;
    const end = crowd.at[i + 1];
    for (let k = crowd.at[i]; k < end; k++) addPush(i, hits[k], k, depth);
    return;
  }
  // moved or woken since crowdBegin, or the rows changed
  const n = zGather(Z.x[i], Z.z[i], roomOf(i) + SEP_R);
  for (let k = 0; k < n; k++) if (overlaps(i, zHits()[k], k)) addPush(i, zHits()[k], 0, DEPTH);
}
/** Whether hit k of the last gather, zombie j, overlaps zombie i; writes DEPTH as the kernel does. */
function overlaps(i: number, j: number, k: number): boolean {
  const rr = roomOf(i) + roomOf(j);
  const d2 = zHitD2()[k];
  const d = Math.sqrt(d2) + 1e-4;
  DEPTH[0] = (rr - d) / d;
  return j !== i && d2 < rr * rr;
}
// Isolate each overlap from loop-carried doubles. The combined loop boxed about 27 KB per siege step.
function addPush(i: number, j: number, k: number, depth: Float64Array): void {
  if (Z.state[j] === DYING) return;
  const x = Z.x[i];
  const z = Z.z[i];
  if (Z.state[j] === DORMANT && shoveSleeper(j, x, z, depth[k])) return;
  const push = depth[k] * (Z.type[j] === BOSS ? 1 : 0.5);
  SEP[0] += (x - Z.x[j]) * push;
  SEP[1] += (z - Z.z[j]) * push;
}

/** Moves sleeper j out by `s` × its offset from (x, z), 1 m at most (a depth taken before somebody moved can be
 *  thousands), unless that lands on a blocked cell; whether it moved. */
function shoveSleeper(j: number, x: number, z: number, s: number): boolean {
  const ox = Z.x[j] - x;
  const oz = Z.z[j] - z;
  const k = Math.min(s, 1 / (Math.sqrt(ox * ox + oz * oz) + 1e-4));
  const nx = Z.x[j] + ox * k;
  const nz = Z.z[j] + oz * k;
  if (blockedCell(Math.floor(nx + HALF), Math.floor(nz + HALF))) return false;
  Z.x[j] = nx;
  Z.z[j] = nz;
  return true;
}

/** Position-based separation, then integration with sliding collision against blocked cells. */
export function zombieMove(i: number, dt: number, T: ZombieType): void {
  const x = Z.x[i];
  const z = Z.z[i];
  separate(i);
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
  if (Z.mode[i] === MOVE) Z.ph[i] += (Math.sqrt(dx * dx + dz * dz) * TAU) / stepLength(i, T.stride);
  else if (Z.mode[i] === IDLE) Z.mt[i] += dt;
}

function stepLength(i: number, base: number): number {
  return hostType(Z.host[i])?.stride ?? base;
}

// In the last pocket allow single-file passage past stationary neutral guards. Terrain remains solid.
export function closingGap(i: number): boolean {
  return (
    G.finalSpawned &&
    G.bossDead &&
    G.waveLeft > 0 &&
    (G.waveLeft <= ZOMBIE.stragglers || lateSweep()) &&
    Z.wave[i] > 0 &&
    Z.tgt[i] === -1
  );
}
