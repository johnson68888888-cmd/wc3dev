// Soldier step: targeting, shooting, path following, pushing, sliding, infection; then the hero and training.

import { angDiff, hypot, lerpAngle, rearm, TAU } from '@wc3dev/core';
import { ORDER_RULES, orderLostTarget } from '@wc3dev/rts/sim';
import { targetable } from '../buildings/detect.ts';
import { trainStep } from '../buildings/train.ts';
import { SUN_ARROW } from '../data/awakening.ts';
import { CALDERA, FURNACE } from '../data/caldera.ts';
import { isMortar } from '../data/frontier.ts';
import { STAG } from '../data/lords.ts';
import { isHealer } from '../data/priest.ts';
import { SETS } from '../data/sets.ts';
import { MORTAR } from '../data/siege.ts';
import { THORN_TIDE } from '../data/thornwood-skills.ts';
import { SOLDIER } from '../data/units.ts';
import { ZT } from '../data/zombies.ts';
import { auraShot } from '../gear/legend.ts';
import { setPieces } from '../gear/sets.ts';
import { multiShot, waveStep, weaponReady, weaponWave } from '../heroes/awakening.ts';
import { meleeHeroHit } from '../heroes/blade-skills.ts';
import { ghoulClaw, ghoulRising } from '../heroes/ghouls.ts';
import { heroStep, heroUnit } from '../heroes/hero.ts';
import { autocastStep } from '../heroes/hero-autocast.ts';
import { auraRate, skillStep } from '../heroes/hero-skills.ts';
import { cleave } from '../heroes/iron-skills.ts';
import { frostmourneProc } from '../heroes/lich-skills.ts';
import { ringReach } from '../heroes/shield-ring.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import type { ZombieId } from '../sim/ids.ts';
import { inStasis, stasis } from '../sim/stasis.ts';
import { losFree } from '../world/flow.ts';
import { soldierSpeed } from '../world/slope-speed.ts';
import { zInSight } from '../world/vision.ts';
import { zDodges } from '../zombies/zombie-damage.ts';
import { Z, zId, zRowOf } from '../zombies/zombies.ts';
import { bldAttackStep, focusBuilding } from './bld-attack.ts';
import { campHealStep } from './camp-heal.ts';
import { rollShot } from './combat-stats.ts';
import { fireSafe } from './foe-target.ts';
import { GUEST } from './guest.ts';
import { attemptCast, lordCasting } from './lord-orders.ts';
import { beginAttack, closeIn, meleeContact, meleeNearest, meleeOpen } from './melee.ts';
import { priestHeal } from './priest.ts';
import { fireProj, strike } from './projectiles.ts';
import { fieldRelease, fieldShot } from './release.ts';
import { SHOT, SHOT_MIN, SHOT_RANGE, SHOT_X, SHOT_Z, zInReach, zNearestClear, zShotClear } from './shot-los.ts';
import { dyingStep } from './soldier-infection.ts';
import { pushApart } from './soldier-spacing.ts';
import { soldierRange, soldierRate } from './stat-mods.ts';
import { uArrived, uGuard, uHeading, uNext, uOnPost, uSettle, uStuckCheck } from './unit-orders.ts';
import { SOL, type Soldier, uGo } from './units.ts';
import { woundStep } from './wounds.ts';
import { zFocus, zNearestExcept } from './z-nearest.ts';
/** Advances every soldier by dt, then the hero's bookkeeping and training. */
export function uUpdate(dt: number): void {
  const field = stasis();
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k] as Soldier;
    if (s.dying) dyingStep(s, dt);
    else if (s.alive && !ghoulRising(s) && !inStasis(field, s)) soldierStep(s, dt);
  }
  GUEST.rules.after(dt);
  campHealStep(dt);
  heroStep();
  ringReach(heroUnit());
  skillStep(dt);
  if (!inStasis(field, SOL[G.hero.slot])) autocastStep();
  waveStep();
  trainStep(dt);
}

/** Dazed: it neither walks nor fights, but the crowd and a throw still move it. */
function standDazed(s: Soldier, dt: number): void {
  s.vx = s.vz = 0;
  if (s.mode !== ANIM.idle) s.mode = ANIM.idle;
  pushApart(s, dt);
}
function soldierStep(s: Soldier, dt: number): void {
  if (isHealer(s.def.key)) priestHeal(s);
  if (s.qn && s.order.kind === 'stop') uNext(s); // halt clears the queue: stop with orders queued is an ended order
  s.cd -= dt;
  s.shotT += dt;
  if (lordCasting(s) || (s.def.guest && GUEST.rules.step(s, dt))) return;
  woundStep(s, dt);
  if (!s.alive) return;
  if (s.daze > 0) {
    standDazed(s, dt);
    return;
  }
  const walk = ORDER_RULES[s.order.kind].walk;
  if (!walk) uGuard(s, dt);
  const focused = s.order.kind === 'target' && s.order.target < -1;
  const moving = focused ? focusBuilding(s, dt) : orders(s, dt, walk);
  if (focused && moving) followPath(s, dt);
  const ox = s.x;
  const oz = s.z;
  pushApart(s, dt);
  const mv = hypot(s.x - ox, s.z - oz);
  s.ph += (mv * TAU) / SOLDIER.stride;
  if (moving && s.mode === ANIM.move) uStuckCheck(s, dt, mv);
}

/** Standing: brakes; a path just walked to its end is an arrival (a patrol sets off on its next leg). */
function stand(s: Soldier): void {
  s.vx *= SOLDIER.idleBrake;
  s.vz *= SOLDIER.idleBrake;
  s.mode = ANIM.idle;
  const arrived = !!s.path;
  s.path = null;
  if (arrived) uArrived(s);
}

/** Row of the zombie to fire at now (in range), or -1. Only orders that acquire pick targets on their own. */
function aim(s: Soldier): number {
  if (s.def.hero && G.hero.st.bladestorm > 0) return -1;
  if (s.order.kind === 'target') return chase(s);
  return ORDER_RULES[s.order.kind].acquire && !uHeading(s) ? pickTarget(s) : -1;
}

const inRange = (s: Soldier, i: number): boolean => reaches(s, i, soldierRange(s));

/** Zombie row i is within `r` of s: ranged soldiers' reach follows the height difference, melee's doesn't. */
const reaches = (s: Soldier, i: number, r: number): boolean =>
  s.def.melee ? meleeContact(s, i, r) : zInReach(s.x, s.z, r, i);

/** Distance within which `s` picks a target: its range, or for a melee unit that can walk or guards its post on
 *  stop, the wider acquire radius. */
function acquireR(s: Soldier): number {
  const r = soldierRange(s);
  const k = s.order.kind;
  const roam = ORDER_RULES[k].walk || (k === 'stop' && uOnPost(s));
  if (s.def.key === STAG && G.stag && !G.stag.rest && G.stag.wait.includes(0)) return THORN_TIDE.far;
  if (s.def.key === CALDERA && !G.furnace?.wait) return FURNACE.reach;
  return s.def.melee && roam ? Math.max(r, SOLDIER.meleeAcquire) : r;
}

/** Track the live row directly on open ground. Only distant or obstructed targets need a path. */
function chase(s: Soldier): number {
  const o = s.order;
  const i = zRowOf(o.target as ZombieId, s.tzi);
  s.tzi = i;
  if (i < 0 || !targetable(i) || (s.f === HUMAN && s.ai && !zInSight(i))) {
    orderLostTarget(o);
    s.tid = -1;
    s.path = null;
    uSettle(s);
    return -1;
  }
  s.tid = o.target as ZombieId;
  if (!allowed(s, i)) {
    s.path = null;
    return -1;
  }
  const x = Z.x[i];
  const z = Z.z[i];
  const direct = inRange(s, i)
    ? s.def.melee
      ? losFree(s.x, s.z, x, z, s.f, 0)
      : zShotClear(s.x, s.z, i)
    : hypot(x - s.x, z - s.z) <= SOLDIER.chase.direct && losFree(s.x, s.z, x, z, s.f);
  if (direct) {
    o.x = x;
    o.z = z;
    s.path = null;
    s.stuck = 0;
    return i;
  }
  // A detour ends as soon as the way opens. Rebuild it if the victim ducks behind cover again.
  const shifted = hypot(x - o.x, z - o.z);
  const ended = s.path ? s.pi >= s.path.length && shifted > SOLDIER.arrive : s.mode !== ANIM.idle;
  if (ended || shifted > SOLDIER.chase.repath) {
    o.x = x;
    o.z = z;
    uGo(s);
  }
  return -1;
}

/** Keeps the current target while valid and in range, else (when ready or idle) the nearest in range; -1 if none. */
function pickTarget(s: Soldier): number {
  if (s.tid > 0) {
    const i = zRowOf(s.tid, s.tzi);
    s.tzi = i;
    if (i < 0) s.tid = -1;
    else if (
      targetable(i) &&
      allowed(s, i) &&
      reaches(s, i, acquireR(s)) &&
      (s.def.melee ? meleeOpen(s, i) : s.cd > 0 || zShotClear(s.x, s.z, i))
    )
      return i;
  }
  if (s.cd > 0 && s.path && !s.def.melee) return -1;
  const zi = s.def.melee ? meleeNearest(s, acquireR(s)) : shotPick(s);
  s.tid = zi >= 0 ? zId(zi) : -1;
  s.tzi = zi;
  return zi;
}
function allowed(s: Soldier, i: number): boolean {
  return (
    !isMortar(s.def.key) ||
    (hypot(s.x - Z.x[i], s.z - Z.z[i]) >= MORTAR.min + ZT[Z.type[i]].rad && (!s.ai || fireSafe(s.f, Z.x[i], Z.z[i])))
  );
}
/** A shooter's new target with a clear line. AI-run shooters focus fire; the player's keep the nearest (they micro by
 *  hand). */
function shotPick(s: Soldier): number {
  SHOT[SHOT_X] = s.x;
  SHOT[SHOT_Z] = s.z;
  SHOT[SHOT_RANGE] = acquireR(s);
  SHOT[SHOT_MIN] = isMortar(s.def.key) ? MORTAR.min : 0;
  zFocus(s.ai, !!s.def.hero, s.def.key === 'sniper');
  const i = zNearestClear(-1, -2, s.f);
  return i >= 0 && allowed(s, i) ? i : -1;
}
function shoot(s: Soldier, dt: number, zi: number): void {
  const want = Math.atan2(Z.x[zi] - s.x, Z.z[zi] - s.z);
  s.yaw = lerpAngle(s.yaw, want, Math.min(1, dt * SOLDIER.turn));
  beginAttack(s);
  if (s.cd > 0 || Math.abs(angDiff(s.yaw, want)) >= SOLDIER.aimTol) return;
  s.cd = rearm(s.cd, soldierRate(s), dt);
  if (s.def.guest) {
    GUEST.rules.blow(s, zi);
    return;
  }
  auraShot(s, auraRate(s) < 1);
  s.shotT = 0;
  if (s.def.melee) {
    blow(s, zi);
    return;
  }
  const p = fieldRelease(s);
  const o = fieldShot(s.def.key);
  const r = rollShot(s);
  const awake = s.def.hero === true && weaponReady();
  fireProj(p.x, p.y, p.z, zi, r.dmg, s.def.atkType, o, s.slot, r.crit, s.f, awake ? SUN_ARROW.main : 0);
  if (s.def.hero) {
    multiShot(s, p.x, p.y, p.z, zi, r.dmg, awake);
    if (r.crit) huntShot(s, p.x, p.y, p.z, zi, r.dmg);
  }
}
function blow(s: Soldier, zi: number): void {
  if (zDodges(zi)) return;
  const ww = s.def.hero === true && G.hero.st.windwalk > 0;
  const r = rollShot(s);
  strike(zi, r.dmg, s.def.atkType, r.crit, s);
  if (s.def.summon) ghoulClaw(zi);
  if (!s.def.hero) return;
  if (r.crit) huntShot(s, s.x, SOLDIER.shotY, s.z, zi, r.dmg);
  weaponWave(s, zi, r.dmg, r.crit);
  cleave(zi, r.dmg);
  meleeHeroHit(zi, r.dmg, ww);
  frostmourneProc(s, zi);
}
function huntShot(s: Soldier, x: number, y: number, z: number, zi: number, dmg: number): void {
  const H = SETS.hunter;
  if (setPieces('hunter') < 3) return;
  const j = zNearestExcept(Z.x[zi], Z.z[zi], H.homingR, zi, null, s.f);
  if (j >= 0) fireProj(x, y, z, j, dmg * H.homing, s.def.atkType, SOLDIER.arrow, s.slot, false);
}
function followPath(s: Soldier, dt: number): void {
  const path = s.path as NonNullable<Soldier['path']>;
  const [wx, wz] = path[s.pi];
  const dx = wx - s.x;
  const dz = wz - s.z;
  const d = hypot(dx, dz);
  s.mode = ANIM.move;
  if (d < (s.pi === path.length - 1 ? SOLDIER.arrive : SOLDIER.waypoint)) {
    s.pi++;
    s.stuck = 0;
    return;
  }
  const sp = Math.min(soldierSpeed(s, dx / d, dz / d), d * SOLDIER.brake + SOLDIER.creep);
  const a = Math.min(1, dt * SOLDIER.accel);
  s.vx += ((dx / d) * sp - s.vx) * a;
  s.vz += ((dz / d) * sp - s.vz) * a;
  s.yaw = lerpAngle(s.yaw, Math.atan2(dx / d, dz / d), Math.min(1, dt * SOLDIER.turn));
}

function sieging(s: Soldier): boolean {
  return (isMortar(s.def.key) || (s.def.key === 'firebearer' && s.ai)) && s.order.kind !== 'target';
}
function orders(s: Soldier, dt: number, walk: boolean): boolean {
  const siege = sieging(s);
  const engaged = siege && bldAttackStep(s, dt, acquireR(s));
  const zi = engaged ? -1 : aim(s);
  const moving = (walk || uHeading(s)) && !!s.path && s.pi < s.path.length;
  if (attemptCast(s, zi)) return false;
  if (engaged) s.stuck = 0;
  else if (zi >= 0 && !inRange(s, zi)) closeIn(s, zi, dt);
  else if (zi >= 0) shoot(s, dt, zi);
  else if (!siege && bldAttackStep(s, dt, acquireR(s))) s.stuck = 0;
  else if (moving) followPath(s, dt);
  else stand(s);
  return moving;
}
