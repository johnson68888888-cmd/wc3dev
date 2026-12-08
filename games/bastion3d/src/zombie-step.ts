// Zombie step: dormant waking, target choice, flow-field steering, attacks, separation, sliding movement.

import { hypot, lerpAngle, TAU } from '@wc3dev/core';
import { ANIM } from './anim-mode.ts';
import { bossStep } from './boss.ts';
import { BLD, type Building, bDamage } from './buildings.ts';
import { blowOn } from './combat-stats.ts';
import { BURN_PANIC } from './data/burn-panic.ts';
import { NIGHT } from './data/night.ts';
import { SKILL } from './data/skills.ts';
import { ZOMBIE, type ZombieType, ZT, ZTYPE } from './data/zombies.ts';
import { fDist, fNext } from './flow.ts';
import { G, zombieSpd } from './game-state.ts';
import { blockedCell, CELL, cellIdx, cellX, cellZ, gBld, gBlock, HALF, SLIDE_SIDE } from './grid.ts';
import { GUARD, guardLeash, nearestSoldier, soldierNear } from './guard.ts';
import { zombieSlope } from './slope-speed.ts';
import { SOL, type Soldier } from './units.ts';
import { zStatusRun } from './zombie-burn.ts';
import { zPow } from './zombie-power.ts';
import { distToCell, Z, ZS, ZSTATE, zGather, zHitD2, zHits, zRemove, zWake } from './zombies.ts';

// module constants for the per-zombie loops (docs/rules/performance.md: property loads cost ~3 % of a step)
const { attack: ATTACK, idle: IDLE, move: MOVE } = ANIM;
const { dormant: DORMANT, dying: DYING } = ZSTATE;
const { boss: BOSS } = ZTYPE;
const { building: BUILDING, free: FREE } = CELL;
const { slow: SLOW } = SKILL.flare;

/** What zombie i does this step; one shared record, so the hot loop allocates nothing. */
const steer = { atkB: null as Building | null, atkU: null as Soldier | null, idle: false };
// steer dx, dz and the slope factor in a typed array: doubles in object fields or call arguments are boxed (Node 27)
const ST = new Float64Array(3);
/** Walking speed factor this step (night, weather), read once per step rather than per zombie. */
let spdK = 1;

/** Advances every zombie by dt; refreshes ZS counts and removes finished corpses. */
export function zUpdate(dt: number): void {
  stepStart();
  for (let i = Z.n - 1; i >= 0; i--) {
    const st = Z.state[i];
    const type = Z.type[i];
    if (st === DYING) {
      Z.mt[i] += dt;
      if (Z.mt[i] > (type === BOSS ? ZOMBIE.bossCorpseT : ZOMBIE.corpseT)) zRemove(i);
      continue;
    }
    ZS.live++;
    ZS.byType[type]++;
    if (st === DORMANT) {
      ZS.dormant++;
      dormantStep(i, dt);
      continue;
    }
    ZS.active++;
    if (type === BOSS) bossStep(i, dt);
    else activeStep(i, dt, ZT[type]);
  }
}

/** Clears the ZS counts and reads this step's speed factor. */
function stepStart(): void {
  ZS.live = 0;
  ZS.active = 0;
  ZS.dormant = 0;
  ZS.byType.fill(0);
  spdK = (G.night ? NIGHT.spd : 1) * zombieSpd();
}

/** Next think of zombie i in base × [1, 2), base by state, hashed from (i, step) rather than drawn from a stream.
 *  No double crosses a call (a returned draw or a passed base): V8 boxes those when it doesn't inline, ~5 KB a step. */
function rethink(i: number, dormant: boolean): void {
  const base = dormant ? ZOMBIE.think : ZOMBIE.retarget;
  const h = Math.imul((i + 1) ^ Math.imul(G.step, 0x9e3779b1), 0x85ebca6b);
  Z.think[i] = base + base * (((h ^ (h >>> 13)) >>> 0) / 4294967296);
}

/** Dormant: count down a staggered alarm, else now and then check for the flow field or soldiers nearby. */
function dormantStep(i: number, dt: number): void {
  Z.mt[i] += dt;
  if (Z.wakeT[i] > 0) {
    Z.wakeT[i] -= dt;
    if (Z.wakeT[i] <= 0) zWake(i);
    return;
  }
  Z.think[i] -= dt;
  if (Z.think[i] > 0) return;
  rethink(i, true);
  const c = cellIdx(Z.x[i], Z.z[i]);
  if ((c >= 0 && fDist[c] < ZOMBIE.wakeFlow) || soldierNear(i)) zWake(i);
}

// one call site of move (a stunned zombie goes through walk / move too): a second makes V8 less likely to inline it
function activeStep(i: number, dt: number, T: ZombieType): void {
  ST.fill(0);
  steer.atkB = null;
  steer.atkU = null;
  steer.idle = false;
  const stunned = Z.stun[i] > 0;
  zStatusRun(i, dt);
  // stunned: stands (walk brakes it), attacks nothing, still pushed by the crowd
  if (stunned) steer.idle = true;
  else {
    seek(i, dt, T);
    if (Z.burn[i] > 0) panic(i);
  }
  if (!stunned && (steer.atkB || steer.atkU)) attack(i, dt, T);
  else walk(i, dt, T);
  move(i, dt, T);
}

/** Picks what an active zombie goes for: a soldier it chases, else the flow field (or a building in the way). */
function seek(i: number, dt: number, T: ZombieType): void {
  Z.think[i] -= dt;
  if (Z.think[i] <= 0) {
    rethink(i, false);
    Z.tgt[i] = nearestSoldier(i);
  }
  if (Z.camp[i] > 0 && !G.finalSpawned && guardHome(i)) return;
  const tg = Z.tgt[i] >= 0 ? SOL[Z.tgt[i]] : null;
  if (tg?.alive) chaseSoldier(i, dt, T, tg);
  else {
    Z.tgt[i] = -1;
    followFlow(i, T);
    if (steer.atkB) turnTo(i, dt, steer.atkB.x - Z.x[i], steer.atkB.z - Z.z[i], ZOMBIE.aimTurn);
  }
}

/** A camp guard with no intruder to chase heads home, or (there) has just fallen asleep (guard.ts); returns whether
 *  it is handled this step. */
function guardHome(i: number): boolean {
  const g = guardLeash(i);
  if (g === GUARD.chase) return false;
  if (g === GUARD.slept) steer.idle = true;
  else {
    ST[0] = GUARD.dx;
    ST[1] = GUARD.dz;
  }
  return true;
}

/** A burning zombie's steer heading is turned by a jitter hashed from (id, time slot): stateless, no RNG draw. A
 *  target already in reach still gets attacked (seek set it); only the walk direction is shaken. */
function panic(i: number): void {
  const h0 = Math.imul((i + 1) ^ Math.imul(Math.floor(G.time / BURN_PANIC.period) + 1, 0x9e3779b1), 0x85ebca6b);
  const h = h0 ^ (h0 >>> 13);
  const a = (((h >>> 0) / 4294967296) * 2 - 1) * BURN_PANIC.maxTurn;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = ST[0];
  ST[0] = x * c - ST[1] * s;
  ST[1] = x * s + ST[1] * c;
}

function turnTo(i: number, dt: number, dx: number, dz: number, rate: number): void {
  Z.yaw[i] = lerpAngle(Z.yaw[i], Math.atan2(dx, dz), Math.min(1, dt * rate));
}

function chaseSoldier(i: number, dt: number, T: ZombieType, tg: Soldier): void {
  const ex = tg.x - Z.x[i];
  const ez = tg.z - Z.z[i];
  const d = hypot(ex, ez) + 1e-6;
  if (d < T.rad + ZOMBIE.reachSoldier) steer.atkU = tg;
  else {
    ST[0] = ex / d;
    ST[1] = ez / d;
  }
  turnTo(i, dt, ex, ez, ZOMBIE.aimTurn);
}

/** Steers along the flow field toward the camp; a building in the way (or under the zombie) becomes the target. */
function followFlow(i: number, T: ZombieType): void {
  const x = Z.x[i];
  const z = Z.z[i];
  const c = cellIdx(x, z);
  if (c < 0) {
    // off the map: head for the middle
    const d = hypot(x, z) + 1e-6;
    ST[0] = -x / d;
    ST[1] = -z / d;
    return;
  }
  if (gBlock[c] === BUILDING) {
    steer.atkB = BLD[gBld[c]]; // standing on a building cell (placed on top of it)
    return;
  }
  const nx = fNext[c];
  if (nx < 0) steer.idle = true;
  else if (gBlock[nx] === BUILDING && distToCell(x, z, nx) < T.rad + ZOMBIE.reachBuilding) steer.atkB = BLD[gBld[nx]];
  else aimAt(x, z, nx);
}

/** Unit steer direction from (x, z) to flow cell nx, or halfway to the cell after it across open ground. */
function aimAt(x: number, z: number, nx: number): void {
  let tx = cellX(nx);
  let tz = cellZ(nx);
  const n2 = fNext[nx];
  if (gBlock[nx] !== BUILDING && n2 >= 0 && gBlock[n2] === FREE) {
    // look one more step ahead to cut zig-zags in open ground
    tx = (tx + cellX(n2)) * 0.5;
    tz = (tz + cellZ(n2)) * 0.5;
  }
  const dx = tx - x;
  const dz = tz - z;
  const d = hypot(dx, dz);
  ST[0] = d > 1e-6 ? dx / d : dx;
  ST[1] = d > 1e-6 ? dz / d : dz;
}

/** Hits at ZOMBIE.hitAt of each attack cycle. */
function attack(i: number, dt: number, T: ZombieType): void {
  if (Z.mode[i] !== ATTACK) {
    Z.mode[i] = ATTACK;
    Z.mt[i] = 0;
  }
  const u0 = (Z.mt[i] / T.atk + Z.vr[i]) % 1;
  Z.mt[i] += dt;
  const u1 = (Z.mt[i] / T.atk + Z.vr[i]) % 1;
  if (u0 < ZOMBIE.hitAt && (u1 >= ZOMBIE.hitAt || u1 < u0)) {
    if (steer.atkU) blowOn(steer.atkU, T.dmg * zPow(i), T.atkType);
    else if (steer.atkB?.alive) bDamage(steer.atkB, T.bdmg * zPow(i), T.atkType);
  }
  Z.vx[i] *= ZOMBIE.atkBrake;
  Z.vz[i] *= ZOMBIE.atkBrake;
}

function walk(i: number, dt: number, T: ZombieType): void {
  if (Z.mode[i] === ATTACK) Z.mt[i] = 0;
  Z.mode[i] = steer.idle ? IDLE : MOVE;
  zombieSlope(i, ST);
  const sp = steer.idle ? 0 : (Z.slow[i] > 0 ? T.spd * SLOW : T.spd) * spdK * ST[2] * (Z.burn[i] > 0 ? BURN_PANIC.spdMul : 1);
  const a = Math.min(1, dt * ZOMBIE.accel);
  Z.vx[i] += (ST[0] * sp - Z.vx[i]) * a;
  Z.vz[i] += (ST[1] * sp - Z.vz[i]) * a;
  if (hypot(Z.vx[i], Z.vz[i]) > ZOMBIE.turnMinSpd) turnTo(i, dt, Z.vx[i], Z.vz[i], ZOMBIE.walkTurn);
}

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
  let px = 0;
  let pz = 0;
  const n = zGather(x, z, rad + SEP_R);
  const hits = zHits();
  const hd2 = zHitD2();
  for (let k = 0; k < n; k++) {
    const j = hits[k];
    if (j === i || Z.state[j] === DYING) continue;
    const rr = rad + ZT[Z.type[j]].rad;
    const d2 = hd2[k];
    if (d2 >= rr * rr) continue;
    const d = Math.sqrt(d2) + 1e-4;
    if (Z.state[j] === DORMANT && shoveSleeper(j, x, z, (rr - d) / d)) continue;
    const push = ((rr - d) / d) * (Z.type[j] === BOSS ? 1 : 0.5);
    px += (x - Z.x[j]) * push;
    pz += (z - Z.z[j]) * push;
  }
  SEP[0] = px;
  SEP[1] = pz;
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
function move(i: number, dt: number, T: ZombieType): void {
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
