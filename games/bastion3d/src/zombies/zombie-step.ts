// Zombie step: dormant waking, target choice, flow-field steering, attacks; movement in zombie-move.ts.

import { hypot, lerpAngle } from '@wc3dev/core';
import { followDuty } from '../ai/horde-missions.ts';
import { bossStep } from '../boss/boss.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { beyond } from '../data/girth.ts';
import { BLOOD_THIRST } from '../data/thornwood-skills.ts';
import { fieldRank, siegeRange, ZOMBIE, type ZombieType, ZRANK, ZTYPE } from '../data/zombies.ts';
import { fieldSpeed } from '../heroes/relic-fields.ts';
import { ringOf } from '../heroes/shield-ring.ts';
import { shieldWallStep } from '../heroes/shield-wall.ts';
import { hostStart, hostStep } from '../legion/combat.ts';
import { paceOf } from '../legion/pace.ts';
import { hostReach } from '../legion/skills.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { CAN_HIT, hitRow } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { drainedZombie } from '../thornwood/marks.ts';
import { stagHeld } from '../thornwood/stag.ts';
import { GUEST } from '../units/guest.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { ESCORT, escortStep } from '../unsealed/escort.ts';
import { fDist, fNext, losFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBld, gBlock, gGate, HALF, inMap, N } from '../world/grid.ts';
import { zombieSlope } from '../world/slope-speed.ts';
import { chaseHop } from './chase-path.ts';
import { pileBegin, pileSpeed } from './corpse-pile.ts';
import { crowdBegin } from './crowd.ts';
import { aimAt, marchFactor, marchHop } from './front-march.ts';
import { GUARD, guardLeash } from './guard.ts';
import { startsCast, startsRaze } from './guard-cast.ts';
import { marchNest } from './nest-march.ts';
import { faceX, faceZ, inCast, siegeMark } from './siege-cast.ts';
import { spit } from './spitter.ts';
import { HOLD, SQUADS } from './squads.ts';
import { reachTo } from './stand.ts';
import { slowSpeed } from './status.ts';
import { castRange, dormantStep, pickTarget } from './wake-step.ts';
import { casting } from './witch.ts';
import { zombieAttack } from './zombie-attack.ts';
import { zPanic, zStatusRun } from './zombie-burn.ts';
import { zKill } from './zombie-damage.ts';
import { closingGap, zombieMove } from './zombie-move.ts';
import { foeOf, zWalkK } from './zombie-power.ts';
import { distToCell, Z, ZS, ZSTATE } from './zombies.ts';

// module constants for the per-zombie loops (docs/rules/performance.md: property loads cost ~3 % of a step)
const { attack: ATTACK, idle: IDLE, move: MOVE } = ANIM;
const { dormant: DORMANT, dying: DYING } = ZSTATE;
const { boss: BOSS } = ZTYPE;
const { building: BUILDING, free: FREE } = CELL;
/** What zombie i does this step; one shared record, so the hot loop allocates nothing. */
const steer = { atkB: null as Building | null, atkU: null as Soldier | null, idle: false };
// Steer dx, dz, slope and march factors in a typed array to avoid boxing doubles in the hot loop.
const ST = new Float64Array(4);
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
    else activeStep(i, dt, foeOf(i));
  }
  shieldWallStep(dt);
}
/** Ages corpses (corpse-pile.ts), finds every zombie's overlaps (crowd.ts), clears the ZS counts and reads this
 *  step's speed factor. */
function stepStart(dt: number): void {
  pileBegin(dt);
  crowdBegin();
  ZS.live = 0;
  ZS.active = 0;
  ZS.dormant = 0;
  ZS.byType.fill(0);
  spdK = zWalkK();
}
// one call site of move (a stunned zombie goes through walk / move too): a second makes V8 less likely to inline it
function activeStep(i: number, dt: number, T: ZombieType): void {
  ST.fill(0);
  ST[3] = 1;
  steer.atkB = null;
  steer.atkU = null;
  steer.idle = false;
  const stunned = Z.stun[i] > 0;
  zStatusRun(i, dt);
  if (Z.state[i] === ZSTATE.dying) return;
  if (Z.host[i] && hostStep(i, dt, stunned)) return;
  if ((Z.rank[i] === ZRANK.caldera && G.furnace?.spell) || stagHeld(i) || GUEST.rules.holds(i)) return;
  // stunned: stands (walk brakes it), attacks nothing, still pushed by the crowd
  if (stunned) steer.idle = true;
  else seek(i, dt, T);
  if (Z.burn[i] > 0 && !stunned) zPanic(i, ST);
  if (Z.rank[i] === ZRANK.witch) {
    if (!stunned && casting(i, dt)) return;
    holdBack();
  }
  resolveAttack(i, dt, T, stunned);
}
function holdBack(): void {
  if (steer.atkB || steer.atkU) steer.idle = true;
  steer.atkB = null;
  steer.atkU = null;
}
function resolveAttack(i: number, dt: number, T: ZombieType, stunned: boolean): void {
  if (steer.atkB && (Z.rank[i] === ZRANK.spitter || (!stunned && startsRaze(i, steer.atkB)))) {
    steer.atkB = null;
    steer.idle = true;
  }
  if (steer.atkB && Z.rank[i] === ZRANK.breaker) {
    Z.hp[i] = 0;
    zKill(i);
    return;
  }
  if (!stunned && (steer.atkB || steer.atkU)) {
    if (Z.host[i]) {
      hostStart(i, steer.atkU, steer.atkB);
      return;
    }
    if (Z.rank[i] === ZRANK.spitter) spit(i, dt);
    else zombieAttack(i, dt, T, steer);
  } else walk(i, dt, T);
  zombieMove(i, dt, T);
}
const specialMarch = (i: number) =>
  (Z.duty[i] >= ESCORT && escortStep(i, ST)) ||
  ((Z.duty[i] || Z.host[i]) && followDuty(i, ST)) ||
  (Z.sq[i] > SQUADS && marchNest(i, ST));
function seek(i: number, dt: number, T: ZombieType): void {
  pickTarget(i, dt);
  if (specialMarch(i)) {
    steer.idle = ST[0] === 0 && ST[1] === 0;
    return;
  }
  if (Z.camp[i] > 0 && !Z.wave[i] && guardHome(i)) return;
  if (Z.tgt[i] < -1) {
    const b = siegeMark(i);
    if (b && inCast(i, b, castRange(i))) {
      steer.atkB = b;
      turnTo(i, dt, faceX(i, b) - Z.x[i], faceZ(i, b) - Z.z[i], ZOMBIE.aimTurn);
      return;
    }
    Z.think[i] = 0;
  }
  const tg = Z.tgt[i] >= 0 ? SOL[Z.tgt[i]] : null;
  if (!tg?.alive || (tg.def.hero && G.hero.st.windwalk > 0) || !chaseSoldier(i, dt, T, tg)) {
    Z.tgt[i] = -1;
    followFlow(i, T);
    if (steer.atkB) turnTo(i, dt, steer.atkB.x - Z.x[i], steer.atkB.z - Z.z[i], ZOMBIE.aimTurn);
  }
}
// Camp guards resume the siege in the final assault.
function guardHome(i: number): boolean {
  if (G.finalSpawned && !fieldRank(Z.rank[i])) return false;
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

/** Chase the soldier around terrain. The siege field remains the fallback for a cut-off target. */
function reachable(i: number, d: number, tg: Soldier): boolean {
  return d < reachTo(i, tg) && (!siegeRange(Z.rank[i]) || losFree(Z.x[i], Z.z[i], tg.x, tg.z, Z.f[i]));
}
function clearReach(i: number, tg: Soldier, range: number): boolean {
  return hypot(tg.x - Z.x[i], tg.z - Z.z[i]) <= range && losFree(Z.x[i], Z.z[i], tg.x, tg.z, Z.f[i]);
}
function opensAttack(i: number, tg: Soldier, T: ZombieType): boolean {
  if (startsCast(i, tg, steer)) return true;
  if (
    Z.host[i] &&
    clearReach(i, tg, Math.max(hostReach(i) + beyond(tg.def), ringOf(tg) + T.rad + ZOMBIE.reachSoldier))
  ) {
    steer.atkU = tg;
    return true;
  }
  return false;
}
function chaseSoldier(i: number, dt: number, T: ZombieType, tg: Soldier): boolean {
  if (opensAttack(i, tg, T)) return true;
  const next = chaseHop(cellIdx(Z.x[i], Z.z[i]), cellIdx(tg.x, tg.z));
  if (next >= 0) {
    const dx = cellX(next) - Z.x[i];
    const dz = cellZ(next) - Z.z[i];
    const len = hypot(dx, dz) + 1e-6;
    ST[0] = dx / len;
    ST[1] = dz / len;
    return true;
  }
  const ex = tg.x - Z.x[i];
  const ez = tg.z - Z.z[i];
  const d = hypot(ex, ez) + 1e-6;
  if (!Z.host[i] && reachable(i, d, tg)) steer.atkU = tg;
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
  if (gBlock[c] === BUILDING && gGate[c] !== 2) {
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
  else if (gBlock[nx] === BUILDING && gGate[nx] !== 2 && distToCell(x, z, nx) < T.rad + ZOMBIE.reachBuilding)
    hitBuilding(i, gBld[nx]);
  else if (closingGap(i)) aimAt(ST, x, z, nx, false);
  else if (Z.wave[i] && !Z.burn[i] && !Z.slow[i] && !Z.camp[i] && gBlock[nx] === FREE) {
    ST[3] = marchFactor(fDist[c], T.spd);
    const hop = marchHop(c, nx, Z.id[i]);
    aimAt(ST, x, z, hop, hop === nx);
  } else aimAt(ST, x, z, nx, true);
}
/** Zombie i goes for building id in its way, or stands when its faction may not attack it (sim/faction.ts). */
function hitBuilding(i: number, id: number): void {
  const b = BLD[id];
  if (CAN_HIT[hitRow(Z.f[i]) + b.f] === 1) steer.atkB = b;
  else steer.idle = true;
}
function walk(i: number, dt: number, T: ZombieType): void {
  if (Z.mode[i] === ATTACK) Z.mt[i] = 0;
  Z.mode[i] = steer.idle ? IDLE : MOVE;
  zombieSlope(i, ST);
  const slow = Z.slow[i] > 0 ? slowSpeed(i) : 1;
  const sp = steer.idle
    ? 0
    : (Z.host[i] || Z.rage[i] > 0 ? paceOf(i, T.spd) : T.spd) *
      (G.hero.fields.length ? fieldSpeed(Z.x[i], Z.z[i], slow) : slow) *
      (drainedZombie(i) ? BLOOD_THIRST.spd : 1) *
      spdK *
      ST[2] *
      ST[3] *
      pileSpeed(i);
  const a = Math.min(1, dt * ZOMBIE.accel);
  Z.vx[i] += (ST[0] * sp - Z.vx[i]) * a;
  Z.vz[i] += (ST[1] * sp - Z.vz[i]) * a;
  if (hypot(Z.vx[i], Z.vz[i]) > ZOMBIE.turnMinSpd) turnTo(i, dt, Z.vx[i], Z.vz[i], ZOMBIE.walkTurn);
}
