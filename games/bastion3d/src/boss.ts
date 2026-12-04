// Boss sim: picks targets, times attacks and roars, walks the flow field. The view animates what it decides.
import { angDiff, smooth } from '@wc3dev/core';
import { blockedAt, cellIdx, cx2w, gBlock, HALF, inMap, N } from './grid.ts';
import { fNext } from './flow.ts';
import { SR } from './sim-rng.ts';
import { E, EV } from './events.ts';
import { BOSS_DEF as D, ZT } from './data/zombies.ts';
import { distToCell, Z, zEach, zIndexOf } from './zombies.ts';
import { bDamage, BLD } from './buildings.ts';
import { SOL, uDamage } from './units.ts';
import { G } from './game.ts';

export type BossAct = 'idle' | 'walk' | 'attack' | 'roar';

/** act: 'idle' | 'walk' | 'attack' | 'roar'; t = seconds into it; seq bumps on every new act (the view replays it). */
export const BOSS = { act: 'idle' as BossAct, t: 0, fired: false, seq: 0, atkCd: 0, roarT: 0 };

export function bossReset(): void {
  Object.assign(BOSS, { act: 'idle', t: 0, fired: false, seq: 0, atkCd: 0, roarT: 0 });
}
function play(act: BossAct): void {
  if (BOSS.act === act && (act === 'idle' || act === 'walk')) return;
  BOSS.act = act;
  BOSS.t = 0;
  BOSS.fired = false;
  BOSS.seq++;
}
/** Boss spawned: it enters roaring. */
export function bossSpawned(): void {
  BOSS.roarT = 0;
  play('roar');
}
export function bossDied(): void {
  play('idle');
}

function impact(i: number): void {
  const x = Z.x[i] + Math.sin(Z.yaw[i]) * D.reach;
  const z = Z.z[i] + Math.cos(Z.yaw[i]) * D.reach;
  EV.emit(E.bossImpact, x, 0, z);
  const r2 = D.impactR * D.impactR;
  for (const b of BLD) {
    if (!b.alive) continue;
    const h = b.def.w / 2;
    const dx = Math.max(Math.abs(x - b.x) - h, 0);
    const dz = Math.max(Math.abs(z - b.z) - h, 0);
    if (dx * dx + dz * dz <= r2) bDamage(b, ZT[3].bdmg);
  }
  for (const s of SOL) if (s.alive && Math.hypot(s.x - x, s.z - z) < D.impactR) uDamage(s, ZT[3].dmg);
}
const alarm = (j: number): void => {
  if (Z.state[j] === 0) Z.wakeT[j] = 0.2 + SR.zombies();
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

/** Soldier in reach, else a building cell next to the body: [x, z] or null. */
function findTarget(x: number, z: number): [number, number] | null {
  for (const s of SOL) if (s.alive && Math.hypot(s.x - x, s.z - z) < D.solReach) return [s.x, s.z];
  const ix = Math.floor(x + HALF);
  const iz = Math.floor(z + HALF);
  for (let dz = -3; dz <= 3; dz++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (!inMap(ix + dx, iz + dz)) continue;
      const c = (iz + dz) * N + ix + dx;
      if (gBlock[c] === 2 && distToCell(x, z, c) < D.bldReach) return [cx2w(c % N), cx2w((c / N) | 0)];
    }
  }
  return null;
}

/** One sim step for the boss at zombie slot i (called from zUpdate). */
export function bossStep(i: number, dt: number): void {
  if (busy()) {
    if (!actDone()) {
      advance(i, dt);
      return;
    }
    play('walk');
  }
  BOSS.atkCd -= dt;
  BOSS.roarT += dt;
  const x = Z.x[i];
  const z = Z.z[i];
  const target = findTarget(x, z);
  if (target && BOSS.atkCd <= 0) {
    Z.yaw[i] = Math.atan2(target[0] - x, target[1] - z);
    BOSS.atkCd = D.atkCd;
    play('attack');
    advance(i, dt);
    return;
  }
  if (BOSS.roarT > D.roarEvery) {
    BOSS.roarT = 0;
    play('roar');
    advance(i, dt);
    return;
  }
  play('walk');
  walk(i, dt);
}

const shove = { i: 0, x: 0, z: 0 };
function shoveVisit(j: number, d2: number): void {
  if (j === shove.i || Z.state[j] === 2) return;
  const dd = Math.sqrt(d2) + 1e-3;
  const p = ((D.shoveR - dd) / dd) * 0.5;
  Z.x[j] += (Z.x[j] - shove.x) * p;
  Z.z[j] += (Z.z[j] - shove.z) * p;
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
    for (let k = 0; k < 2 && fNext[nx] >= 0 && gBlock[fNext[nx]] === 0; k++) nx = fNext[nx];
    dx = cx2w(nx % N) - x;
    dz = cx2w((nx / N) | 0) - z;
  }
  const want = Math.atan2(dx, dz);
  Z.yaw[i] += angDiff(Z.yaw[i], want) * Math.min(1, dt * 1.5);
  const fx = Math.sin(Z.yaw[i]);
  const fz = Math.cos(Z.yaw[i]);
  const sp = ZT[3].spd * smooth(0.2, 1, Math.cos(angDiff(Z.yaw[i], want)));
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
}
/** Slot of the live boss, or -1. */
export const bossIndex = (): number => (G.bossId < 0 ? -1 : zIndexOf(G.bossId));
