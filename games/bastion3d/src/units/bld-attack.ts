// A soldier with no zombie to fight attacks the nearest enemy building it knows: melee walks up and strikes,
// ranged shoots (a firebearer's pot sets it alight). Only orders that acquire targets do this; a stop or hold soldier
// strikes only what is already in reach, a walking order (attack-move, patrol) goes over to it.
import { angDiff, hypot, lerpAngle, rearm } from '@wc3dev/core';
import { ORDER_RULES } from '@wc3dev/rts/sim';
import { BLD, type Building, bDamage } from '../buildings/buildings.ts';
import { SOLDIER } from '../data/units.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { soldierSpeed } from '../world/slope-speed.ts';
import { clearLine } from '../world/vision.ts';
import { Z } from '../zombies/zombies.ts';
import { rollShot } from './combat-stats.ts';
import { edgeDist, foeBld } from './foe-target.ts';
import { beginAttack } from './melee.ts';
import { fireGround, pitBody } from './pit-shot.ts';
import { fireAtBld } from './proj-foe.ts';
import { fieldRelease, fieldShot } from './release.ts';
import { soldierRange, soldierRate } from './stat-mods.ts';
import { uHeading } from './unit-orders.ts';
import type { Soldier } from './units.ts';

/** Soldier s's step against an enemy building (acq: its acquire radius); false when there is none to attack. */
export function bldAttackStep(s: Soldier, dt: number, acq: number): boolean {
  const rule = ORDER_RULES[s.order.kind];
  if (!rule.acquire || uHeading(s) || (s.def.hero && G.hero.st.bladestorm > 0)) return false;
  const reach = soldierRange(s) + (s.def.melee ? SOLDIER.rad : 0);
  const id = foeBld(s.x, s.z, rule.walk ? Math.max(acq, reach) : reach, s.f, s.def.key === 'mortar', s.ai);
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
