// Boss sim: picks targets, times attacks and roars, walks the flow field. The view animates what it decides.

import { angDiff, hypot, lerpAngle, rearm, smooth, TAU } from '@wc3dev/core';
import { kingChoice } from '../ai/horde-king.ts';
import { horde } from '../ai/horde-state.ts';
import { BLD, bDamage } from '../buildings/buildings.ts';
import { SPECIAL_STATS } from '../data/foe-stats.ts';
import { ELITE } from '../data/night.ts';
import { BOSS_PHASE as BP, BOSS_DEF as D, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { E, EV, KING_MOVE } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { SOL, uDamage } from '../units/units.ts';
import { fNext } from '../world/flow.ts';
import { blockedAt, CELL, cellIdx, cellX, cellZ, gBld, gBlock, gGate, HALF, inMap, N } from '../world/grid.ts';
import { zBldPow, zOutfit } from '../zombies/zombie-power.ts';
import { distToCell, Z, ZSTATE, zEach, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { aftershock, slamPoint } from './boss-echo.ts';
import { BOSS, bossPace, bossPlay } from './boss-state.ts';
import { trampleTrees } from './tree-crush.ts';

function impact(i: number, charge = false): void {
  const { x, z } = slamPoint(i);
  EV.emit(E.bossImpact, x, 0, z, Number(charge));
  trampleTrees(x, z, Z.f[i]);
  const r2 = D.impactR * D.impactR;
  for (const b of BLD) {
    if (!b.alive || !canHit(Z.f[i], b.f)) continue;
    const h = b.def.w / 2;
    const dx = Math.max(Math.abs(x - b.x) - h, 0);
    const dz = Math.max(Math.abs(z - b.z) - h, 0);
    if (dx * dx + dz * dz <= r2) bDamage(b, ZT[ZTYPE.boss].bdmg * zBldPow(i), ZT[ZTYPE.boss].atkType, Z.f[i]);
  }
  for (const s of SOL)
    if (s.alive && canHit(Z.f[i], s.f) && hypot(s.x - x, s.z - z) < D.impactR)
      uDamage(s, ZT[ZTYPE.boss].dmg, ZT[ZTYPE.boss].atkType, Z.f[i]);
}
const alarm = (j: number): void => {
  if (Z.state[j] === ZSTATE.dormant) Z.wakeT[j] = D.wakeMin + SR.zombies();
};
function roar(i: number): void {
  EV.emit(E.bossRoar);
  zEach(Z.x[i], Z.z[i], D.wakeR, alarm);
}
/** Advances the current act; attack and roar fire once at their moment. */
function advance(i: number, dt: number): void {
  const prev = BOSS.t;
  BOSS.t += dt;
  if (BOSS.act === 'attack' && BOSS.phase >= 2 && prev < BP.echoAt && BOSS.t >= BP.echoAt) aftershock(i);
  if (BOSS.fired) return;
  if (BOSS.act === 'attack' && BOSS.t >= D.impactAt) {
    BOSS.fired = true;
    impact(i);
  } else if (BOSS.act === 'roar' && BOSS.t >= D.roarAt) {
    BOSS.fired = true;
    roar(i);
  }
}
const busy = () => BOSS.act === 'attack' || BOSS.act === 'roar';
const actDone = () => BOSS.t >= (BOSS.act === 'attack' ? D.attackDur : D.roarDur);

/** findTarget's result (one scratch object, no array per step). */
const target = { x: 0, z: 0 };
function setTarget(x: number, z: number): boolean {
  target.x = x;
  target.z = z;
  return true;
}
/** Soldier in reach, else a building cell next to the body, into `target`; false if none. */
function findTarget(x: number, z: number, f = -1): boolean {
  for (const s of SOL) {
    if (f >= 0 && (!canHit(f, s.f) || s.dying || (s.def.hero && G.hero.st.windwalk > 0))) continue;
    if (s.alive && hypot(s.x - x, s.z - z) < D.solReach) return setTarget(s.x, s.z);
  }
  return findBuilding(x, z, f);
}
function findBuilding(x: number, z: number, f: number): boolean {
  const ix = Math.floor(x + HALF);
  const iz = Math.floor(z + HALF);
  const r = Math.ceil(D.bldReach);
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      if (!inMap(ix + dx, iz + dz)) continue;
      const c = (iz + dz) * N + ix + dx;
      if (gBlock[c] !== CELL.building || distToCell(x, z, c) >= D.bldReach) continue;
      if (f < 0 || canHit(f, BLD[gBld[c]].f)) return setTarget(cellX(c), cellZ(c));
    }
  }
  return false;
}

/** Checks HP thresholds for phase 2 (summon guards + unlock charge) and phase 3 (enrage + Death Nova). */
function checkPhase(i: number): void {
  const frac = Z.mhp[i] > 0 ? Z.hp[i] / Z.mhp[i] : 1;
  if (BOSS.phase < 2 && frac <= BP.p2Hp) {
    BOSS.phase = 2;
    BOSS.chargeCd = 2;
    const h = horde();
    if (h) h.summon = true;
    else spawnPhaseGuards(Z.x[i], Z.z[i]);
    EV.emit(E.bossPhase, Z.x[i], 0, Z.z[i], 2);
    if (!h) bossPlay('roar');
  } else if (BOSS.phase < 3 && frac <= BP.p3Hp) {
    BOSS.phase = 3;
    BOSS.novaCd = 2;
    EV.emit(E.bossPhase, Z.x[i], 0, Z.z[i], 3);
    if (!horde()) bossPlay('roar');
  }
}
function spawnPhaseGuards(bx: number, bz: number): void {
  EV.emit(E.kingMove, bx, 0, bz, 0, KING_MOVE.summon);
  const el = ELITE[ZRANK.elite];
  for (let k = 0; k < BP.p2Guards; k++) {
    const a = (k / BP.p2Guards) * TAU;
    const gx = bx + Math.cos(a) * BP.guardRing;
    const gz = bz + Math.sin(a) * BP.guardRing;
    if (blockedAt(gx, gz)) continue;
    const j = zSpawn(el.type, gx, gz, true, G.wave);
    if (j < 0) continue;
    Z.rank[j] = ZRANK.elite;
    zOutfit(j, SPECIAL_STATS.elite.hp, el.sc, true);
  }
}
function deathNova(i: number): void {
  const x = Z.x[i];
  const z = Z.z[i];
  const r2 = BP.novaR * BP.novaR;
  for (const b of BLD) {
    if (!b.alive || !canHit(Z.f[i], b.f)) continue;
    const h = b.def.w / 2;
    const dx = Math.max(Math.abs(x - b.x) - h, 0);
    const dz = Math.max(Math.abs(z - b.z) - h, 0);
    if (dx * dx + dz * dz <= r2) bDamage(b, BP.novaBldDmg * zBldPow(i), ZT[ZTYPE.boss].atkType, Z.f[i]);
  }
  for (const s of SOL)
    if (s.alive && canHit(Z.f[i], s.f) && hypot(s.x - x, s.z - z) <= BP.novaR)
      uDamage(s, BP.novaUnitDmg, ZT[ZTYPE.boss].atkType, Z.f[i]);
  EV.emit(E.bossNova, x, 0, z, BP.novaR);
}

/** Finds a soldier 5..16 m away to charge toward during phase 2+. */
function chargeTarget(x: number, z: number): boolean {
  for (const s of SOL) {
    if (!s.alive) continue;
    const d = hypot(s.x - x, s.z - z);
    if (d >= BP.chargeMin && d <= BP.chargeMax) return setTarget(s.x, s.z);
  }
  return false;
}

function tickCharge(i: number, dt: number): boolean {
  if (BOSS.chargeT <= 0) return false;
  BOSS.chargeT = Math.max(0, BOSS.chargeT - dt);
  walk(i, dt, BP.chargeSpd);
  if (BOSS.chargeT <= 0 || findTarget(Z.x[i], Z.z[i], horde() ? Z.f[i] : -1)) {
    BOSS.chargeT = 0;
    impact(i, true);
  }
  return true;
}

function tickNova(i: number, dt: number): void {
  if (BOSS.phase < 3) return;
  BOSS.novaCd -= dt;
  if (BOSS.novaCd > 0 || horde()) return;
  BOSS.novaCd = BP.novaCd;
  deathNova(i);
}

/** One sim step for the boss at zombie slot i (called from zUpdate). */
export function bossStep(i: number, dt: number): void {
  checkPhase(i);
  tickNova(i, dt);
  if (busy()) {
    if (!actDone()) {
      advance(i, dt);
      return;
    }
    bossPlay('walk');
  }
  const atkCd = BOSS.phase >= 3 ? D.atkCd * BP.p3AtkMul : D.atkCd;
  BOSS.atkCd -= dt;
  BOSS.roarT += dt;
  if (BOSS.phase >= 2) BOSS.chargeCd -= dt;
  if (!tickCharge(i, dt)) chooseAct(i, dt, atkCd);
}

function fixedAct(x: number, z: number): string {
  if (BOSS.atkCd <= 0 && findTarget(x, z)) return 'attack';
  if (BOSS.phase >= 2 && BOSS.chargeCd <= 0 && chargeTarget(x, z)) return 'charge';
  return BOSS.roarT > D.roarEvery ? 'roar' : 'walk';
}

function chooseAct(i: number, dt: number, atkCd: number): void {
  const x = Z.x[i];
  const z = Z.z[i];
  const h = horde();
  const choice = h ? kingChoice(i, h) : null;
  const skill = choice?.skill ?? fixedAct(x, z);
  if (skill === 'nova') {
    BOSS.novaCd = BP.novaCd;
    deathNova(i);
    return;
  }
  if (skill === 'summon' && h) {
    h.summon = false;
    spawnPhaseGuards(x, z);
    bossPlay('roar');
    advance(i, dt);
    return;
  }
  if (choice) setTarget(choice.x, choice.z);
  if (skill === 'attack') {
    Z.yaw[i] = Math.atan2(target.x - x, target.z - z);
    BOSS.atkCd = rearm(BOSS.atkCd, atkCd, dt);
    EV.emit(E.kingMove, x, 0, z, 0, KING_MOVE.lift);
    bossPlay('attack');
    advance(i, dt);
    return;
  }
  if (skill === 'charge') {
    Z.yaw[i] = Math.atan2(target.x - x, target.z - z);
    BOSS.chargeCd = BP.chargeCd;
    BOSS.chargeT = BP.chargeDur;
    EV.emit(E.kingMove, x, 0, z, 0, KING_MOVE.charge);
    EV.emit(E.bossRoar);
    bossPlay('walk');
    return;
  }
  if (skill === 'roar') {
    BOSS.roarT = choice ? 0 : BOSS.roarT - D.roarEvery;
    bossPlay('roar');
    advance(i, dt);
    return;
  }
  bossPlay('walk');
  walk(i, dt, bossPace());
}

const shove = { i: 0, x: 0, z: 0 };
/** Pushes zombie j out of the boss's shove circle, but never onto a blocked cell. The distance is measured again: the
 *  hash's d2 is from the start of the step, and dividing by a stale near-zero distance flung zombies off the map. */
function shoveVisit(j: number): void {
  if (j === shove.i || Z.state[j] === ZSTATE.dying) return;
  const ox = Z.x[j] - shove.x;
  const oz = Z.z[j] - shove.z;
  const dd = Math.sqrt(ox * ox + oz * oz) + 1e-3;
  if (dd >= D.shoveR) return;
  const p = ((D.shoveR - dd) / dd) * 0.5;
  const nx = Z.x[j] + ox * p;
  const nz = Z.z[j] + oz * p;
  if (blockedAt(nx, nz)) return;
  Z.x[j] = nx;
  Z.z[j] = nz;
}

/** Heads along the flow field (or straight forward while charging), shoving small zombies aside. */
function walk(i: number, dt: number, spdMul = 1): void {
  const x = Z.x[i];
  const z = Z.z[i];
  let dx = -x;
  let dz = -z;
  const c = cellIdx(x, z);
  if (c >= 0 && fNext[c] >= 0) {
    const nx = fNext[c];
    dx = cellX(nx) - x;
    dz = cellZ(nx) - z;
  }
  const want = BOSS.chargeT > 0 ? Z.yaw[i] : Math.atan2(dx, dz);
  Z.yaw[i] = lerpAngle(Z.yaw[i], want, Math.min(1, dt * D.turn));
  const fx = Math.sin(Z.yaw[i]);
  const fz = Math.cos(Z.yaw[i]);
  const sp = ZT[ZTYPE.boss].spd * spdMul * smooth(D.turnSlow, 1, Math.cos(angDiff(Z.yaw[i], want)));
  let nx = x + fx * sp * dt;
  let nz = z + fz * sp * dt;
  if (kingBlocked(i, nx, z, Math.sign(fx), 0)) nx = x;
  if (kingBlocked(i, nx, nz, 0, Math.sign(fz))) nz = z;
  shove.i = i;
  shove.x = nx;
  shove.z = nz;
  zEach(nx, nz, D.shoveR, shoveVisit);
  Z.x[i] = nx;
  Z.z[i] = nz;
  trampleTrees(nx, nz, Z.f[i]);
}
let bossRow = -1;
/** Row of the boss (alive or a corpse), or -1; the last row is checked first, so the per-frame call does not scan. */
export function bossIndex(): number {
  bossRow = G.bossId === -1 ? -1 : zRowOf(G.bossId, bossRow);
  return bossRow;
}

// Use the next actual flow cell. Fold the collision margin in tight turns without entering terrain or enemy walls.
function kingBlocked(i: number, x: number, z: number, dx: number, dz: number) {
  const c = cellIdx(x, z);
  if (c < 0 || (gBlock[c] !== CELL.free && gGate[c] !== 2)) return true;
  const ahead = cellIdx(x + dx * D.bodyR, z + dz * D.bodyR);
  return ahead >= 0 && gBlock[ahead] === CELL.building && gGate[ahead] !== 2 && BLD[gBld[ahead]]?.f !== Z.f[i];
}
