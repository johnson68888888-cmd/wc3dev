// Soldier step: targeting and shooting, path following, crowd pushing, sliding movement, infection, training.

import { angDiff, hypot, lerpAngle, rearm, TAU } from '@wc3dev/core';
import { ANIM } from './anim-mode.ts';
import { SOLDIER } from './data/units.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { astar, nearestFree } from './flow.ts';
import { G } from './game-state.ts';
import { blockedAt, cellIdx, cellX, cellZ } from './grid.ts';
import { fireProj } from './projectiles.ts';
import { SOL, type Soldier, trainStep } from './units.ts';
import { MAX_RAD, Z, ZSTATE, zGather, zHitD2, zHits, zId, zNearest, zRowOf, zSpawn } from './zombies.ts';

// module constant for the per-zombie loops (docs/rules/performance.md)
const { dying: DYING } = ZSTATE;

/** Advances every soldier by dt, then barracks training. */
export function uUpdate(dt: number): void {
  for (const s of SOL) {
    if (s.dying) dyingStep(s, dt);
    else if (s.alive) soldierStep(s, dt);
  }
  trainStep(dt);
}

/** Infection: the body rises as a walker. */
function dyingStep(s: Soldier, dt: number): void {
  s.mt += dt;
  if (s.mt <= SOLDIER.riseT) return;
  s.dying = false;
  zSpawn(ZTYPE.walker, s.x, s.z, true);
  G.infected++;
  EV.emit(E.soldierRise, s.x, 0.5, s.z);
}

function soldierStep(s: Soldier, dt: number): void {
  s.cd -= dt;
  s.shotT += dt;
  const zi = pickTarget(s);
  const moving = !!s.path && s.pi < s.path.length;
  if (zi >= 0) shoot(s, dt, zi);
  else if (moving) followPath(s, dt);
  else {
    s.vx *= SOLDIER.idleBrake;
    s.vz *= SOLDIER.idleBrake;
    s.mode = ANIM.idle;
    s.path = null;
  }
  const ox = s.x;
  const oz = s.z;
  pushApart(s, dt);
  const mv = hypot(s.x - ox, s.z - oz);
  s.ph += (mv * TAU) / SOLDIER.stride;
  if (moving && s.mode === ANIM.move) stuckCheck(s, dt, mv);
}

/** Keeps the current target while valid and in range, else (when ready or idle) the nearest in range; -1 if none. */
function pickTarget(s: Soldier): number {
  if (s.tid > 0) {
    const i = zRowOf(s.tid, s.tzi);
    s.tzi = i;
    if (i < 0) s.tid = -1;
    else if (Z.state[i] !== DYING && hypot(Z.x[i] - s.x, Z.z[i] - s.z) <= s.def.range + ZT[Z.type[i]].rad) return i;
  }
  if (s.cd > 0 && s.path) return -1;
  const zi = zNearest(s.x, s.z, s.def.range);
  s.tid = zi >= 0 ? zId(zi) : -1;
  s.tzi = zi;
  return zi;
}

/** Stop, turn and shoot (attack-move). */
function shoot(s: Soldier, dt: number, zi: number): void {
  const want = Math.atan2(Z.x[zi] - s.x, Z.z[zi] - s.z);
  s.yaw = lerpAngle(s.yaw, want, Math.min(1, dt * SOLDIER.turn));
  s.vx *= SOLDIER.aimBrake;
  s.vz *= SOLDIER.aimBrake;
  s.mode = ANIM.attack;
  if (s.cd > 0 || Math.abs(angDiff(s.yaw, want)) >= SOLDIER.aimTol) return;
  const sniper = s.def.key === 'sniper';
  s.cd = rearm(s.cd, s.def.rate, dt);
  s.shotT = 0;
  const sx = Math.sin(s.yaw);
  const sz = Math.cos(s.yaw);
  const y = SOLDIER.shotY;
  fireProj(s.x + sx * 0.4, y, s.z + sz * 0.4, zi, s.def.dmg, sniper ? SOLDIER.sniperShot : SOLDIER.arrow);
  if (sniper) EV.emit(E.sniperShot, s.x + sx * 0.7, y, s.z + sz * 0.7);
}

function followPath(s: Soldier, dt: number): void {
  const path = s.path as NonNullable<Soldier['path']>;
  const [wx, wz] = path[s.pi];
  const dx = wx - s.x;
  const dz = wz - s.z;
  const d = hypot(dx, dz);
  s.mode = ANIM.move;
  if (d < (s.pi === path.length - 1 ? 0.15 : 0.5)) {
    s.pi++;
    s.stuck = 0;
    return;
  }
  const sp = Math.min(s.def.spd, d * 4 + 0.5);
  const a = Math.min(1, dt * SOLDIER.accel);
  s.vx += ((dx / d) * sp - s.vx) * a;
  s.vz += ((dz / d) * sp - s.vz) * a;
  s.yaw = lerpAngle(s.yaw, Math.atan2(dx / d, dz / d), Math.min(1, dt * SOLDIER.turn));
}

/** Push out of overlapping living zombies (an inline loop over gathered hits: a visitor's d2 argument is boxed). */
function zombiePush(s: Soldier): void {
  const x = s.x;
  const z = s.z;
  const n = zGather(x, z, SOLDIER.rad + MAX_RAD);
  const hits = zHits();
  const hd2 = zHitD2();
  for (let k = 0; k < n; k++) {
    const j = hits[k];
    if (Z.state[j] === DYING) continue;
    const rr = SOLDIER.rad + ZT[Z.type[j]].rad;
    const d2 = hd2[k];
    if (d2 >= rr * rr || d2 <= 1e-6) continue;
    const d = Math.sqrt(d2);
    const p = ((rr - d) / d) * 0.5;
    push.px += (x - Z.x[j]) * p;
    push.pz += (z - Z.z[j]) * p;
  }
}

// push accumulator (module scratch: no allocation per soldier)
const push = { px: 0, pz: 0 };
/** Separation from other soldiers, zombies push soldiers a little (no walking through crowds), then move. */
function pushApart(s: Soldier, dt: number): void {
  push.px = 0;
  push.pz = 0;
  const gap = SOLDIER.spacing;
  for (let k = 0; k < SOL.length; k++) {
    const o = SOL[k];
    if (o === s || !o.alive) continue;
    const dx = s.x - o.x;
    const dz = s.z - o.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= gap * gap || d2 <= 1e-6) continue;
    const d = Math.sqrt(d2);
    const p = ((gap - d) / d) * 0.5;
    push.px += dx * p;
    push.pz += dz * p;
  }
  zombiePush(s);
  const pl = hypot(push.px, push.pz);
  const pm = SOLDIER.pushSpeed * dt + 0.02;
  const k = pl > pm ? pm / pl : 1;
  slide(s, s.vx * dt + push.px * k, s.vz * dt + push.pz * k);
}

/** Moves by (mx, mz) with sliding collision; never ends inside a blocked cell. */
function slide(s: Soldier, mx: number, mz: number): void {
  const ox = s.x;
  const oz = s.z;
  const r = SOLDIER.rad;
  let nx = ox + mx;
  if (blockedAt(nx + Math.sign(mx) * r, oz + r * 0.7) || blockedAt(nx + Math.sign(mx) * r, oz - r * 0.7)) nx = ox;
  let nz = oz + mz;
  if (blockedAt(nx + r * 0.7, nz + Math.sign(mz) * r) || blockedAt(nx - r * 0.7, nz + Math.sign(mz) * r)) nz = oz;
  if (blockedAt(nx, nz) && !blockedAt(ox, oz)) {
    nx = ox;
    nz = oz;
  }
  if (blockedAt(nx, nz)) {
    const c = cellIdx(nx, nz);
    const f = c >= 0 ? nearestFree(c) : -1;
    if (f >= 0) {
      nx = cellX(f);
      nz = cellZ(f);
    }
  }
  s.x = nx;
  s.z = nz;
}

/** Re-paths to the order goal after SOLDIER.stuckT s of barely moving. */
function stuckCheck(s: Soldier, dt: number, moved: number): void {
  if (moved >= s.def.spd * dt * SOLDIER.stuckFrac) {
    s.stuck = 0;
    return;
  }
  s.stuck += dt;
  if (s.stuck <= SOLDIER.stuckT) return;
  s.path = astar(s.x, s.z, s.gx, s.gz);
  s.pi = 0;
  s.stuck = 0;
}
