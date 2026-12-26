// Building step: construction, repair, wells dousing fire, fire damage, tower, ballista and catapult
// shots, deferred flow-field refresh after wall damage.

import { rearm } from '@wc3dev/core';
import { spikeShots } from '../ai/horde-economy.ts';
import type { AtkType } from '../data/damage.ts';
import { BOLT_LIFT, SHOTS, towerLift } from '../data/shots.ts';
import { FLOW_DEF } from '../data/zombies.ts';
import { buildingFireStep } from '../fire/building-fire.ts';
import { wellStep } from '../fire/well.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { foeBld, foeIndex, foeSol } from '../units/foe-target.ts';
import { fireAtBld, fireAtSol } from '../units/proj-foe.ts';
import { PERCH_SOURCE } from '../units/proj-store.ts';
import { fireProj, type ProjOpts } from '../units/projectiles.ts';
import { SHOT, SHOT_MIN, SHOT_RANGE, SHOT_X, SHOT_Z, zNearestClear } from '../units/shot-los.ts';
import { SOL } from '../units/units.ts';
import { zFocus } from '../units/z-nearest.ts';
import { FLOW } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { bldDmg, bldRange, bldRate, bldSplash, towerExtra } from './bld-mods.ts';
import { BLD, type Building, constructStep } from './buildings.ts';
import { launchHeight, launchX, launchZ, traverseTime, winding } from './catapult.ts';
import { repairStep } from './repair.ts';
import { setLevel } from './upgrade.ts';

export function bUpdate(dt: number): void {
  foeIndex();
  wellStep(dt);
  buildingFireStep(dt);
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive) continue;
    if (!b.done) {
      constructStep(b, dt);
      continue;
    }
    if (b.winter > 0) winterStep(b, dt);
    if (b.rep > 0) repairStep(b, dt);
    if (b.st.range && !b.def.mech && !b.def.spire) weaponStep(b, dt);
  }
  if (!FLOW.soft) return;
  FLOW.softT += dt;
  if (FLOW.softT <= FLOW_DEF.wallHpGap) return;
  FLOW.softT = 0;
  FLOW.soft = false;
  FLOW.dirty = true;
}

/** Ballista / catapult shot options; splash set per shot from the building's level (no object per shot). */
const frost: ProjOpts = { ...SHOTS.frost, splash: 0 };
const bolt: ProjOpts = { ...SHOTS.bolt, splash: 0 };
const stone: ProjOpts = { ...SHOTS.stone, splash: 0 };

function arrowHeight(b: Building): number {
  return SHOTS.arrowY + (b.def.key === 'tower' ? towerLift(b.lv) : 0);
}
function fireTower(b: Building, zi: number, dmg: number, atk: AtkType): void {
  fireProj(b.x, arrowHeight(b), b.z, zi, dmg, atk, SHOTS.arrow, -1, false, b.f);
  const extra = towerExtra(b);
  let prev = zi;
  SHOT[SHOT_MIN] = 0;
  for (let k = 0; k < extra; k++) {
    const z2 = zNearestClear(prev, b.id, b.f);
    if (z2 < 0) break;
    fireProj(
      b.x + SHOTS.arrow2 * (k + 1),
      arrowHeight(b),
      b.z - SHOTS.arrow2,
      z2,
      dmg,
      atk,
      SHOTS.arrow,
      -1,
      false,
      b.f,
    );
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
  const interval = bldRate(b) - traverseTime(b);
  b.cd -= dt;
  if (b.cd > 0) return;
  SHOT[SHOT_X] = b.x;
  SHOT[SHOT_Z] = b.z;
  SHOT[SHOT_RANGE] = range;
  SHOT[SHOT_MIN] = st.minRange ?? 0;
  zFocus(true, true);
  const zi = zNearestClear(-1, b.id, b.f);
  if (zi < 0) {
    if (foeShot(b, range, dmg, atk)) b.cd = rearm(b.cd, interval, dt);
    else if (b.cd <= 0) {
      b.castAt = undefined;
      b.cd = SHOTS.idleScan;
    }
    return;
  }
  if (traverseTime(b) && winding(b, Z.x[zi], Z.z[zi])) return;
  b.cd = rearm(b.cd, interval, dt);
  if (b.def.key === 'tower') {
    fireTower(b, zi, dmg, atk);
    return;
  }
  b.shotT = G.time;
  const splash = bldSplash(b);
  if (b.def.key === 'frost') {
    fireFrost(b, zi, dmg, atk);
    return;
  }
  if (b.def.key === 'catapult' || b.def.key === 'dock') {
    fireStone(b, zi, dmg, atk, splash);
    return;
  }
  fireBolt(b, zi, dmg, atk, splash);
}
function fireBolt(b: Building, zi: number, dmg: number, atk: AtkType, splash: number): void {
  b.aimYaw = Math.atan2(Z.x[zi] - b.x, Z.z[zi] - b.z);
  const out = SHOTS.boltOut;
  bolt.splash = splash;
  bolt.site = defenceSource(b) === -1 ? undefined : b.id;
  bolt.soundSource = b.def.key === 'spike' ? PERCH_SOURCE.spike : undefined;
  for (let shot = 0; shot < spikeShots(b.def.key); shot++)
    fireProj(
      b.x + shot * SHOTS.arrow2 + Math.sin(b.aimYaw) * out,
      SHOTS.boltY + (b.def.key === 'ballista' && b.lv > 1 ? BOLT_LIFT : 0),
      b.z + Math.cos(b.aimYaw) * out,
      zi,
      dmg,
      atk,
      bolt,
      defenceSource(b),
      false,
      b.f,
    );
}

function prepareStone(b: Building, splash: number): void {
  stone.ember = b.st.model === 'catapult2' ? 'stone' : false;
  stone.arc = b.def.key === 'dock' ? SHOTS.shoreArc : SHOTS.stone.arc;
  stone.splash = splash;
  stone.soundSource = b.def.key === 'dock' ? PERCH_SOURCE.dock : undefined;
}
function fireStone(b: Building, zi: number, dmg: number, atk: AtkType, splash: number): void {
  prepareStone(b, splash);

  fireProj(launchX(b), launchHeight(b), launchZ(b), zi, dmg, atk, stone, -1, false, b.f);
}
function shotY(b: Building, o: ProjOpts): number {
  if (o === stone) return launchHeight(b);
  return o === bolt ? SHOTS.boltY + (b.def.key === 'ballista' && b.lv > 1 ? BOLT_LIFT : 0) : arrowHeight(b);
}
/** No zombie in range: the nearest enemy soldier, else enemy building, in range takes the shot; false if none. */
function foeShot(b: Building, range: number, dmg: number, atk: AtkType): boolean {
  const o = foeRound(b);
  const siege = o === stone;

  const k = foeSol(b.x, b.z, range, b.f);
  if (k >= 0) {
    if (siege && winding(b, SOL[k].x, SOL[k].z)) return false;
    const y = shotY(b, o);
    if (defenceSource(b) !== -1) aimDefence(b, SOL[k]);
    for (let shot = 0; shot < spikeShots(b.def.key); shot++)
      fireAtSol(
        siege ? launchX(b) : b.x + shot * SHOTS.arrow2,
        y,
        siege ? launchZ(b) : b.z,
        k,
        dmg,
        atk,
        o,
        b.f,
        defenceSource(b),
      );
    return true;
  }
  return hitEnemyBuilding(b, range, dmg, atk, o);
}
function hitEnemyBuilding(b: Building, range: number, dmg: number, atk: AtkType, o: ProjOpts): boolean {
  const siege = o === stone;
  const id = foeBld(b.x, b.z, range, b.f);
  if (id < 0 || id === b.id) return false;
  if (siege && winding(b, BLD[id].x, BLD[id].z)) return false;
  const y = shotY(b, o);
  if (defenceSource(b) !== -1) aimDefence(b, BLD[id]);
  else b.shotT = G.time;
  for (let shot = 0; shot < spikeShots(b.def.key); shot++)
    fireAtBld(
      siege ? launchX(b) : b.x + shot * SHOTS.arrow2,
      y,
      siege ? launchZ(b) : b.z,
      BLD[id] as Building,
      dmg,
      atk,
      o,
      defenceSource(b),
      b.f,
    );
  return true;
}

function winterStep(b: Building, dt: number): void {
  b.winter = Math.max(0, b.winter - dt * G.rules.buildSpeed);
  if (b.winter < 1e-8) {
    b.winter = 0;
    setLevel(b, 2);
    EV.emit(E.upgraded, b.x, 0, b.z, 0, b.id);
  }
}
function fireFrost(b: Building, zi: number, dmg: number, atk: AtkType): void {
  frost.splash = bldSplash(b);
  fireProj(
    b.x,
    SHOTS.arrowY,
    b.z,
    zi,
    dmg,
    atk,
    frost,
    b.lv === 1 ? PERCH_SOURCE.frost : PERCH_SOURCE.winter,
    false,
    b.f,
  );
  return;
}

function foeRound(b: Building) {
  const o = b.def.key === 'catapult' || b.def.key === 'dock' ? stone : b.def.key === 'tower' ? SHOTS.arrow : bolt;
  if (o === stone) prepareStone(b, bldSplash(b));
  if (o === bolt) {
    bolt.splash = b.def.splash ?? 0;
    bolt.site = defenceSource(b) === -1 ? undefined : b.id;
    bolt.soundSource = b.def.key === 'spike' ? PERCH_SOURCE.spike : undefined;
  }
  return o;
}

function aimDefence(b: Building, target: { x: number; z: number }) {
  b.shotT = G.time;
  b.aimYaw = Math.atan2(target.x - b.x, target.z - b.z);
}
function defenceSource(b: Building) {
  const k = b.def.key;
  return k === 'D03' || k === 'D04' || k === 'D05' ? PERCH_SOURCE[k] : -1;
}
