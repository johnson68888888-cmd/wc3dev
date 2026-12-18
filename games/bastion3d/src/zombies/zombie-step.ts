// Zombie step: dormant waking, target choice, flow-field steering, attacks; movement in zombie-move.ts.
import { hypot, lerpAngle } from '@wc3dev/core';
import { bossStep } from '../boss/boss.ts';
import { BLD, type Building, bDamage } from '../buildings/buildings.ts';
import { KNELL, verseAt } from '../data/father.ts';
import { guardOffset, guardReach, SPITTER, ZOMBIE, type ZombieType, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { frostArmorHit } from '../heroes/lich-skills.ts';
import { fieldSpeed } from '../heroes/relic-fields.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { CAN_HIT, hitRow } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { blowOn } from '../units/combat-stats.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { fDist, fNext, losFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBld, gBlock, HALF, inMap, N } from '../world/grid.ts';
import { zombieSlope } from '../world/slope-speed.ts';
import { pileBegin, pileSpeed } from './corpse-pile.ts';
import { engageFather } from './father.ts';
import { GUARD, guardLeash, nearestSoldier, soldierNear } from './guard.ts';
import { marchNest } from './nest-march.ts';
import { ramContact, rankBurst } from './rank-burst.ts';
import { spit } from './spitter.ts';
import { HOLD, SQUADS } from './squads.ts';
import { slowSpeed } from './status.ts';
import { zPanic, zStatusRun } from './zombie-burn.ts';
import { zKill } from './zombie-damage.ts';
import { zombieMove } from './zombie-move.ts';
import { ZRANK_SPD, zBldPow, zPow, zWalkK } from './zombie-power.ts';
import { distToCell, Z, ZS, ZSTATE, zWake } from './zombies.ts';

// module constants for the per-zombie loops (docs/rules/performance.md: property loads cost ~3 % of a step)
const { attack: ATTACK, idle: IDLE, move: MOVE } = ANIM;
const { dormant: DORMANT, dying: DYING } = ZSTATE;
const { boss: BOSS } = ZTYPE;
const { building: BUILDING, free: FREE } = CELL;
const RANK_SPD = ZRANK_SPD;
/** What zombie i does this step; one shared record, so the hot loop allocates nothing. */
const steer = { atkB: null as Building | null, atkU: null as Soldier | null, idle: false };
// steer dx, dz and the slope factor in a typed array: doubles in object fields or call arguments are boxed (Node 27)
const ST = new Float64Array(3);
/** Walking speed factor this step (night, weather), read once per step rather than per zombie. */
let spdK = 1;
/** Advances every zombie by dt; refreshes ZS counts and removes finished corpses. */
export function zUpdate(dt: number): void {
  stepStart(dt);
  for (let i = Z.n - 1; i >= 0; i--) {
    const st = Z.state[i];
    const type = Z.type[i];
    if (st === DYING) continue;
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
/** Ages corpses (corpse-pile.ts), clears the ZS counts and reads this step's speed factor. */
function stepStart(dt: number): void {
  pileBegin(dt);
  ZS.live = 0;
  ZS.active = 0;
  ZS.dormant = 0;
  ZS.byType.fill(0);
  spdK = zWalkK();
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
    if (Z.wakeT[i] <= 0) zWake(i, !Z.camp[i]);
    return;
  }
  Z.think[i] -= dt;
  if (Z.think[i] > 0) return;
  rethink(i, true);
  const c = cellIdx(Z.x[i], Z.z[i]);
  if ((!Z.camp[i] && c >= 0 && fDist[c] < ZOMBIE.wakeFlow) || soldierNear(i)) zWake(i);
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
  else seek(i, dt, T);
  if (Z.burn[i] > 0 && !stunned) zPanic(i, ST);
  if (steer.atkB && Z.rank[i] === ZRANK.spitter) {
    steer.atkB = null;
    steer.idle = true;
  }
  if (steer.atkB && Z.rank[i] === ZRANK.breaker) {
    Z.hp[i] = 0;
    zKill(i);
    return;
  }
  if (!stunned && (steer.atkB || steer.atkU)) {
    if (Z.rank[i] === ZRANK.spitter) spit(i, dt);
    else attack(i, dt, T);
  } else walk(i, dt, T);
  zombieMove(i, dt, T);
}
function pickTarget(i: number, dt: number): void {
  Z.think[i] -= dt;
  const father = Z.rank[i] === ZRANK.father;
  const lost = father && Z.tgt[i] >= 0 && !SOL[Z.tgt[i]]?.alive;
  if (Z.think[i] > 0 && !lost) return;
  // Keep the announced target through windup. If it dies, never move a pending Knell to a bystander.
  if (father && Z.mode[i] === ATTACK && Z.tgt[i] >= 0 && Z.mt[i] < verseAt(Z.mt[i]).hit) {
    if (!lost) return;
    if (Z.mt[i] >= KNELL.start) Z.mt[i] = 0;
  }
  if (Z.rank[i] === ZRANK.spitter) Z.think[i] = SPITTER.think;
  else rethink(i, false);
  Z.tgt[i] = nearestSoldier(i);
}
/** Chase a soldier or follow the flow field toward a building. */
function seek(i: number, dt: number, T: ZombieType): void {
  pickTarget(i, dt);
  if (Z.sq[i] > SQUADS && marchNest(i, ST)) {
    steer.idle = ST[0] === 0 && ST[1] === 0;
    return;
  }
  if (Z.camp[i] > 0 && !G.finalSpawned && guardHome(i)) return;
  const tg = Z.tgt[i] >= 0 ? SOL[Z.tgt[i]] : null;
  if (!tg?.alive || (tg.def.hero && G.hero.st.windwalk > 0) || !chaseSoldier(i, dt, T, tg)) {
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
function turnTo(i: number, dt: number, dx: number, dz: number, rate: number): void {
  Z.yaw[i] = lerpAngle(Z.yaw[i], Math.atan2(dx, dz), Math.min(1, dt * rate));
}
/** Walks straight at soldier tg, sliding along what stands between, and hits it in reach. Where no slide is left, an
 *  enemy building is hit; false for trees, a cliff, water or the horde's own building: the flow field leads around. */
function chaseSoldier(i: number, dt: number, T: ZombieType, tg: Soldier): boolean {
  const ex = tg.x - Z.x[i];
  const ez = tg.z - Z.z[i];
  const d = hypot(ex, ez) + 1e-6;
  if (
    d < guardReach(Z.rank[i], Z.sc[i], T.rad) &&
    ((Z.rank[i] !== ZRANK.leader && Z.rank[i] !== ZRANK.father) || losFree(Z.x[i], Z.z[i], tg.x, tg.z, Z.f[i]))
  )
    steer.atkU = tg;
  else {
    const c = stuckAt(i, T, tg);
    if (c >= 0) {
      const b = gBlock[c] === BUILDING ? BLD[gBld[c]] : null;
      if (!b || CAN_HIT[hitRow(Z.f[i]) + b.f] !== 1) return false;
      steer.atkB = b;
    }
    ST[0] = ex / d;
    ST[1] = ez / d;
  }
  turnTo(i, dt, ex, ez, ZOMBIE.aimTurn);
  return true;
}
/** The blocked cell zombie i faces on its way to tg, or -1 while it can walk on or slide past. */
function stuckAt(i: number, T: ZombieType, tg: Soldier): number {
  const ex = tg.x - Z.x[i];
  const ez = tg.z - Z.z[i];
  const alongX = Math.abs(ex) > Math.abs(ez);
  const c = faced(i, T, alongX ? Math.sign(ex) : 0, alongX ? 0 : Math.sign(ez));
  if (gBlock[c] === FREE) return -1;
  if (Math.abs(alongX ? ez : ex) < ZOMBIE.slideMin) return c;
  return gBlock[faced(i, T, alongX ? 0 : Math.sign(ex), alongX ? Math.sign(ez) : 0)] === FREE ? -1 : c;
}
/** The cell at zombie i's building reach in direction (sx, sz); its own cell at the map edge. */
function faced(i: number, T: ZombieType, sx: number, sz: number): number {
  const r = T.rad + ZOMBIE.reachBuilding;
  const ix = Math.floor(Z.x[i] + HALF + sx * r);
  const iz = Math.floor(Z.z[i] + HALF + sz * r);
  return inMap(ix, iz) ? iz * N + ix : cellIdx(Z.x[i], Z.z[i]);
}
/** Steers along the flow field toward the camp; a building in the way (or under the zombie) becomes the target. A
 *  commander's squad stands at its rally line until it charges (hold.ts). */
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
    hitBuilding(i, gBld[c]); // standing on a building cell (placed on top of it)
    return;
  }
  const q = Z.sq[i];
  if (q !== 0 && fDist[c] <= HOLD[q]) {
    steer.idle = true;
    return;
  }
  const nx = fNext[c];
  if (nx < 0) steer.idle = true;
  else if (gBlock[nx] === BUILDING && distToCell(x, z, nx) < T.rad + ZOMBIE.reachBuilding) hitBuilding(i, gBld[nx]);
  else aimAt(x, z, nx);
}
/** Zombie i goes for building id in its way, or stands when its faction may not attack it (sim/faction.ts). */
function hitBuilding(i: number, id: number): void {
  const b = BLD[id];
  if (CAN_HIT[hitRow(Z.f[i]) + b.f] === 1) steer.atkB = b;
  else steer.idle = true;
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
  const rank = Z.rank[i];

  if (rank === ZRANK.father && steer.atkU) {
    engageFather(i, dt, steer.atkU);
    return;
  }
  if (Z.mode[i] !== ATTACK) {
    Z.mode[i] = ATTACK;
    Z.mt[i] = 0;
  }
  const phase = guardOffset(rank, Z.vr[i]);
  const u0 = (Z.mt[i] / T.atk + phase) % 1;
  Z.mt[i] += dt;
  const u1 = (Z.mt[i] / T.atk + phase) % 1;
  if (u0 < ZOMBIE.hitAt && (u1 >= ZOMBIE.hitAt || u1 < u0)) {
    if (steer.atkU) {
      const damage = T.dmg * zPow(i);
      if (rank) rankBurst(i, steer.atkU, damage, T.atkType);
      blowOn(steer.atkU, damage, T.atkType, Z.f[i]);
      frostArmorHit(steer.atkU, i);
    } else if (steer.atkB?.alive) {
      ramContact(i, steer.atkB);
      bDamage(steer.atkB, T.bdmg * zBldPow(i, steer.atkB.def.key), T.atkType, Z.f[i]);
    }
  }
  const brake = rank && rank !== ZRANK.bloat ? 0 : ZOMBIE.atkBrake;
  Z.vx[i] *= brake;
  Z.vz[i] *= brake;
}
function walk(i: number, dt: number, T: ZombieType): void {
  if (Z.mode[i] === ATTACK) Z.mt[i] = 0;
  Z.mode[i] = steer.idle ? IDLE : MOVE;
  zombieSlope(i, ST);
  const sp = steer.idle
    ? 0
    : T.spd *
      fieldSpeed(Z.x[i], Z.z[i], Z.slow[i] > 0 ? slowSpeed(i) : 1) *
      spdK *
      ST[2] *
      RANK_SPD[Z.rank[i]] *
      pileSpeed(i);
  const a = Math.min(1, dt * ZOMBIE.accel);
  Z.vx[i] += (ST[0] * sp - Z.vx[i]) * a;
  Z.vz[i] += (ST[1] * sp - Z.vz[i]) * a;
  if (hypot(Z.vx[i], Z.vz[i]) > ZOMBIE.turnMinSpd) turnTo(i, dt, Z.vx[i], Z.vz[i], ZOMBIE.walkTurn);
}
