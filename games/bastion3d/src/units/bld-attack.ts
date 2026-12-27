// A soldier with no zombie to fight attacks the nearest enemy building it knows: melee walks up and strikes,
// ranged shoots (a firebearer's pot sets it alight). Only orders that acquire targets do this; a stop or hold soldier
// strikes only what is already in reach, a walking order (attack-move, patrol) goes over to it.

import { angDiff, hypot, lerpAngle, rearm } from '@wc3dev/core';
import { ORDER_RULES, orderLostTarget } from '@wc3dev/rts/sim';
import { BLD, type Building, bDamage } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { isMortar } from '../data/frontier.ts';
import { MORTAR } from '../data/siege.ts';
import { SOLDIER } from '../data/units.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN, isEnemy } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { groundRegion, nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
import { soldierSpeed } from '../world/slope-speed.ts';
import { clearLine } from '../world/vision.ts';
import { Z } from '../zombies/zombies.ts';
import { rollShot } from './combat-stats.ts';
import { edgeDist, foeBld, hasHostileBuildings } from './foe-target.ts';
import { beginAttack } from './melee.ts';
import { fireGround, pitBody } from './pit-shot.ts';
import { fireAtBld } from './proj-foe.ts';
import { acquireR } from './reach.ts';
import { fieldRelease, fieldShot } from './release.ts';
import { soldierRange, soldierRate } from './stat-mods.ts';
import { uHeading, uSettle } from './unit-orders.ts';
import { type Soldier, UNIT_INDEX, uGo } from './units.ts';

/** Find an accessible firing position on the near side, outside a mortar's blind spot.
 * The walker checks range along the way and stops as soon as it can hit. */
function approach(s: Soldier, b: Building, min: number, reach: number): boolean {
  const region = groundRegion(cellIdx(s.x, s.z), s.f);
  const dx = s.x - b.x;
  const dz = s.z - b.z;
  const scale = (b.def.w / 2 + min + 0.6) / (hypot(dx, dz) || 1);
  const c = nearestFree(cellIdx(b.x + dx * scale, b.z + dz * scale), (j) => {
    const x = cellX(j);
    const z = cellZ(j);
    const d = edgeDist(b, x, z);
    return (
      d >= min + SOLDIER.arrive &&
      d <= reach - SOLDIER.arrive &&
      groundRegion(j, s.f) === region &&
      clearLine(x, z, b.x, b.z, b.id)
    );
  });
  if (c < 0) return false;
  s.order.x = cellX(c);
  s.order.z = cellZ(c);
  uGo(s);
  return !!s.path?.length;
}

/** A manual focus order ignores nearby units. Return true only while walking the prepared path. */
export function focusBuilding(s: Soldier, dt: number): boolean {
  const b = BLD[-2 - s.order.target];
  if (b?.alive && isEnemy(s.f, b.f) && (s.f !== HUMAN || inspectable(b))) {
    const d = edgeDist(b, s.x, s.z);
    const min = isMortar(s.def.key) ? MORTAR.min : 0;
    const reach = soldierRange(s) + (s.def.melee ? SOLDIER.rad : 0);
    if (d >= min && d <= reach && clearLine(s.x, s.z, b.x, b.z, b.id)) {
      s.path = null;
      s.stuck = 0;
      attack(s, b, dt);
      return false;
    }
    if (s.path && s.pi < s.path.length) return true;
    if (approach(s, b, min, reach)) return true;
  }
  orderLostTarget(s.order);
  s.path = null;
  uSettle(s);
  s.mode = ANIM.idle;
  s.vx = s.vz = 0;
  return false;
}

/** Soldier s's step against an enemy building; false when there is none to attack. */
export function bldAttackStep(s: Soldier, dt: number): boolean {
  if (!hasHostileBuildings(s.f)) return false;
  const rule = ORDER_RULES[s.order.kind];
  if (!rule.acquire || uHeading(s) || (s.def.hero && G.hero.st.bladestorm > 0)) return false;
  const range = soldierRange(s);
  const reach = range + (s.def.melee ? SOLDIER.rad : 0);
  const search = rule.walk ? Math.max(acquireR(s, range), reach) : reach;
  const id = foeBld(s.x, s.z, search, s.f, isMortar(s.def.key), s.ai);
  if (id < 0) return false;
  const b = BLD[id] as Building;
  const clear = s.def.melee || clearLine(s.x, s.z, b.x, b.z, b.id);
  if (edgeDist(b, s.x, s.z) > reach || !clear) {
    if (!rule.walk) return false;
    steer(s, b.x, b.z, dt);
    return true;
  }
  attack(s, b, dt);
  return true;
}

/** Walks straight at (x, z). */
function steer(s: Soldier, x: number, z: number, dt: number): void {
  const dx = x - s.x;
  const dz = z - s.z;
  const d = hypot(dx, dz) + 1e-6;
  s.mode = ANIM.move;
  const sp = soldierSpeed(s, dx / d, dz / d);
  const a = Math.min(1, dt * SOLDIER.accel);
  s.vx += ((dx / d) * sp - s.vx) * a;
  s.vz += ((dz / d) * sp - s.vz) * a;
  s.yaw = lerpAngle(s.yaw, Math.atan2(dx / d, dz / d), Math.min(1, dt * SOLDIER.turn));
}

function attack(s: Soldier, b: Building, dt: number): void {
  const corpse = pitBody(s, b);
  const x = corpse >= 0 ? Z.x[corpse] : b.x;
  const z = corpse >= 0 ? Z.z[corpse] : b.z;
  const want = Math.atan2(x - s.x, z - s.z);
  s.yaw = lerpAngle(s.yaw, want, Math.min(1, dt * SOLDIER.turn));
  beginAttack(s);
  if (s.cd > 0 || Math.abs(angDiff(s.yaw, want)) >= SOLDIER.aimTol) return;
  s.cd = rearm(s.cd, soldierRate(s), dt);
  s.shotT = 0;
  const r = rollShot(s);
  if (s.def.melee) {
    EV.emit(E.unitBlow, s.x, 0, s.z, Number(r.crit), UNIT_INDEX[s.def.key]);
    bDamage(b, r.dmg, s.def.atkType);
    return;
  }
  if (corpse >= 0) {
    fireGround(s, x, z, r.dmg);
    return;
  }
  const o = fieldShot(s.def.key);
  const p = fieldRelease(s);
  fireAtBld(p.x, p.y, p.z, b, r.dmg, s.def.atkType, o, s.slot, s.f);
}
