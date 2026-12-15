// Building step: construction, repair, wells dousing fire, fire damage, oil barrel fuses, tower, ballista and catapult
// shots, deferred flow-field refresh after wall damage.
import { rearm } from '@wc3dev/core';
import { SHOTS } from '../data/shots.ts';
import { FLOW_DEF } from '../data/zombies.ts';
import { buildingFireStep } from '../fire/building-fire.ts';
import { oilStep } from '../fire/oil.ts';
import { wellStep } from '../fire/well.ts';
import { G } from '../sim/game-state.ts';
import { fireProj, type ProjOpts } from '../units/projectiles.ts';
import { SHOT, SHOT_MIN, SHOT_RANGE, SHOT_X, SHOT_Z, zNearestClear } from '../units/shot-los.ts';
import { FLOW } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { bldDmg, bldRange, bldSplash, towerExtra } from './bld-mods.ts';
import { BLD, type Building, constructStep } from './buildings.ts';
import { repairStep } from './repair.ts';

export function bUpdate(dt: number): void {
  wellStep(dt);
  buildingFireStep(dt);
  oilStep(dt);
  for (const b of BLD) {
    if (!b.alive) continue;
    if (!b.done) {
      constructStep(b, dt);
      continue;
    }
    if (b.rep > 0) repairStep(b, dt);
    if (b.st.range) weaponStep(b, dt);
  }
  if (!FLOW.soft) return;
  FLOW.softT += dt;
  if (FLOW.softT <= FLOW_DEF.wallHpGap) return;
  FLOW.softT = 0;
  FLOW.soft = false;
  FLOW.dirty = true;
}

/** Ballista / catapult shot options; splash set per shot from the building's level (no object per shot). */
const bolt: ProjOpts = { ...SHOTS.bolt, splash: 0 };
const stone: ProjOpts = { ...SHOTS.stone, splash: 0 };

function fireTower(b: Building, zi: number, dmg: number, atk: 'normal' | 'pierce' | 'siege' | 'magic' | 'chaos'): void {
  fireProj(b.x, SHOTS.arrowY, b.z, zi, dmg, atk, SHOTS.arrow, -1, false, b.f);
  const extra = towerExtra(b);
  let prev = zi;
  SHOT[SHOT_MIN] = 0;
  for (let k = 0; k < extra; k++) {
    const z2 = zNearestClear(prev, b.id, b.f);
    if (z2 < 0) break;
    fireProj(b.x + SHOTS.arrow2 * (k + 1), SHOTS.arrowY, b.z - SHOTS.arrow2, z2, dmg, atk, SHOTS.arrow, -1, false, b.f);
    prev = z2;
  }
}

/** Fires at the nearest zombie between the minimum range and the range (b.st = stats of the current upgrade level;
 *  soldiers inside add range and damage, GARRISON). */
function weaponStep(b: Building, dt: number): void {
  const st = b.st;
  const range = bldRange(b);
  const dmg = bldDmg(b);
  const atk = st.atkType ?? b.def.atkType ?? 'normal';
  b.cd -= dt;
  if (b.cd > 0) return;
  SHOT[SHOT_X] = b.x;
  SHOT[SHOT_Z] = b.z;
  SHOT[SHOT_RANGE] = range;
  SHOT[SHOT_MIN] = st.minRange ?? 0;
  const zi = zNearestClear(-1, b.id, b.f);
  if (zi < 0) {
    b.cd = SHOTS.idleScan;
    return;
  }
  b.cd = rearm(b.cd, st.rate ?? 1, dt);
  if (b.def.key === 'tower') {
    fireTower(b, zi, dmg, atk);
    return;
  }
  b.shotT = G.time;
  const splash = bldSplash(b);
  if (b.def.key === 'catapult' || b.def.key === 'dock') {
    stone.splash = splash;
    fireProj(b.x, SHOTS.stoneY, b.z, zi, dmg, atk, stone, -1, false, b.f);
    return;
  }
  b.aimYaw = Math.atan2(Z.x[zi] - b.x, Z.z[zi] - b.z);
  const out = SHOTS.boltOut;
  bolt.splash = splash;
  fireProj(
    b.x + Math.sin(b.aimYaw) * out,
    SHOTS.boltY,
    b.z + Math.cos(b.aimYaw) * out,
    zi,
    dmg,
    atk,
    bolt,
    -1,
    false,
    b.f,
  );
}
