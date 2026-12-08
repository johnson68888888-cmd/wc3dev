// Boss sim: picks targets, times attacks and roars, walks the flow field. The view animates what it decides.
import { angDiff, hypot, lerpAngle, rearm, smooth } from '@wc3dev/core';
import { BOSS, bossPlay } from './boss-state.ts';
import { BLD, bDamage } from './buildings.ts';
import { BOSS_DEF as D, ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { fNext } from './flow.ts';
import { G } from './game-state.ts';
import { blockedAt, CELL, cellIdx, cellX, cellZ, gBlock, HALF, inMap, N } from './grid.ts';
import { SR } from './sim-rng.ts';
import { mudSpeed } from './slope-speed.ts';
import { trampleTrees } from './tree-crush.ts';
import { SOL, uDamage } from './units.ts';
import { distToCell, Z, ZSTATE, zEach, zRowOf } from './zombies.ts';

function impact(i: number): void {
  const x = Z.x[i] + Math.sin(Z.yaw[i]) * D.reach;
  const z = Z.z[i] + Math.cos(Z.yaw[i]) * D.reach;
  EV.emit(E.bossImpact, x, 0, z);
  trampleTrees(x, z);
  const r2 = D.impactR * D.impactR;
  for (const b of BLD) {
    if (!b.alive) continue;
    const h = b.def.w / 2;
    const dx = Math.max(Math.abs(x - b.x) - h, 0);
    const dz = Math.max(Math.abs(z - b.z) - h, 0);
    if (dx * dx + dz * dz <= r2) bDamage(b, ZT[ZTYPE.boss].bdmg, ZT[ZTYPE.boss].atkType);
  }
  for (const s of SOL)
    if (s.alive && hypot(s.x - x, s.z - z) < D.impactR) uDamage(s, ZT[ZTYPE.boss].dmg, ZT[ZTYPE.boss].atkType);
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
  BOSS.t += dt;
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
function findTarget(x: number, z: number): boolean {
  for (const s of SOL) if (s.alive && hypot(s.x - x, s.z - z) < D.solReach) return setTarget(s.x, s.z);
  const ix = Math.floor(x + HALF);
  const iz = Math.floor(z + HALF);
  const r = Math.ceil(D.bldReach);
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      if (!inMap(ix + dx, iz + dz)) continue;
      const c = (iz + dz) * N + ix + dx;
      if (gBlock[c] === CELL.building && distToCell(x, z, c) < D.bldReach) return setTarget(cellX(c), cellZ(c));
    }
  }
  return false;
}

/** One sim step for the boss at zombie slot i (called from zUpdate). */
export function bossStep(i: number, dt: number): void {
  if (busy()) {
    if (!actDone()) {
      advance(i, dt);
      return;
    }
    bossPlay('walk');
  }
  BOSS.atkCd -= dt;
  BOSS.roarT += dt;
  const x = Z.x[i];
  const z = Z.z[i];
  if (BOSS.atkCd <= 0 && findTarget(x, z)) {
    Z.yaw[i] = Math.atan2(target.x - x, target.z - z);
    BOSS.atkCd = rearm(BOSS.atkCd, D.atkCd, dt);
    bossPlay('attack');
    advance(i, dt);
    return;
  }
  if (BOSS.roarT > D.roarEvery) {
    BOSS.roarT -= D.roarEvery;
    bossPlay('roar');
    advance(i, dt);
    return;
  }
  bossPlay('walk');
  walk(i, dt);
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

/** Heads along the flow field (toward the camp without one), turning smoothly, shoving small zombies aside. */
function walk(i: number, dt: number): void {
  const x = Z.x[i];
  const z = Z.z[i];
  let dx = -x;
  let dz = -z;
  const c = cellIdx(x, z);
  if (c >= 0 && fNext[c] >= 0) {
    let nx = fNext[c];
    for (let k = 0; k < 2 && fNext[nx] >= 0 && gBlock[fNext[nx]] === CELL.free; k++) nx = fNext[nx];
    dx = cellX(nx) - x;
    dz = cellZ(nx) - z;
  }
  const want = Math.atan2(dx, dz);
  Z.yaw[i] = lerpAngle(Z.yaw[i], want, Math.min(1, dt * D.turn));
  const fx = Math.sin(Z.yaw[i]);
  const fz = Math.cos(Z.yaw[i]);
  const sp = ZT[ZTYPE.boss].spd * smooth(D.turnSlow, 1, Math.cos(angDiff(Z.yaw[i], want))) * mudSpeed();
  let nx = x + fx * sp * dt;
  let nz = z + fz * sp * dt;
  if (blockedAt(nx + Math.sign(fx) * D.bodyR, z)) nx = x;
  if (blockedAt(nx, nz + Math.sign(fz) * D.bodyR)) nz = z;
  shove.i = i;
  shove.x = nx;
  shove.z = nz;
  zEach(nx, nz, D.shoveR, shoveVisit);
  Z.x[i] = nx;
  Z.z[i] = nz;
  trampleTrees(nx, nz);
}
let bossRow = -1;
/** Row of the boss (alive or a corpse), or -1; the last row is checked first, so the per-frame call does not scan. */
export function bossIndex(): number {
  bossRow = G.bossId === -1 ? -1 : zRowOf(G.bossId, bossRow);
  return bossRow;
}
