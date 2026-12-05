// Zombie horde store (structure of arrays), spatial queries, damage and waking. No three / DOM.
import { createGridHash, TAU } from '@wc3dev/core';
import { bossDied } from './boss-state.ts';
import { ZT } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G } from './game-state.ts';
import { cx2w, HALF, N } from './grid.ts';
import { SR } from './sim-rng.ts';

export const MAXZ = 4200;
/** Zombie type index into ZT: 0 walker, 1 runner, 2 fat, 3 boss. */
export type ZType = 0 | 1 | 2 | 3;
/** state: 0 dormant, 1 active, 2 dying.  mode (animation): 0 move, 1 attack, 2 die, 3 idle */
export const Z = {
  n: 0,
  nextId: 1, // next zombie id (ids are never reused)
  x: new Float32Array(MAXZ),
  z: new Float32Array(MAXZ),
  vx: new Float32Array(MAXZ),
  vz: new Float32Array(MAXZ),
  yaw: new Float32Array(MAXZ),
  hp: new Float32Array(MAXZ),
  mhp: new Float32Array(MAXZ),
  type: new Uint8Array(MAXZ),
  state: new Uint8Array(MAXZ),
  mode: new Uint8Array(MAXZ),
  ph: new Float32Array(MAXZ),
  mt: new Float32Array(MAXZ),
  vr: new Float32Array(MAXZ),
  sc: new Float32Array(MAXZ),
  tint: new Float32Array(MAXZ * 3),
  id: new Int32Array(MAXZ),
  tgt: new Int32Array(MAXZ),
  think: new Float32Array(MAXZ),
  wakeT: new Float32Array(MAXZ),
  hitT: new Float32Array(MAXZ),
  wave: new Uint8Array(MAXZ),
  /** previous-step x / z / yaw / ph: the view interpolates between them and the current values */
  px: new Float32Array(MAXZ),
  pz: new Float32Array(MAXZ),
  pyaw: new Float32Array(MAXZ),
  pph: new Float32Array(MAXZ),
};
/** Per-zombie columns with one value each (tint has three and is moved separately). */
const Z_ARR = [
  Z.x,
  Z.z,
  Z.vx,
  Z.vz,
  Z.yaw,
  Z.hp,
  Z.mhp,
  Z.type,
  Z.state,
  Z.mode,
  Z.ph,
  Z.mt,
  Z.vr,
  Z.sc,
  Z.id,
  Z.tgt,
  Z.think,
  Z.wakeT,
  Z.hitT,
  Z.wave,
  Z.px,
  Z.pz,
  Z.pyaw,
  Z.pph,
];
/** Counts, refreshed by zUpdate every step. */
export const ZS = { live: 0, active: 0, dormant: 0, byType: [0, 0, 0, 0] };

/** Removes every zombie and restarts ids (new game). */
export function zClear(): void {
  Z.n = 0;
  Z.nextId = 1;
  zIndex();
}

/** Adds a zombie; returns its index, or -1 when the store is full. */
export function zSpawn(type: ZType, x: number, z: number, active = true, wave = 0): number {
  if (Z.n >= MAXZ) return -1;
  const i = Z.n++;
  const T = ZT[type];
  Z.x[i] = x;
  Z.z[i] = z;
  Z.vx[i] = 0;
  Z.vz[i] = 0;
  Z.yaw[i] = SR.zombies() * TAU;
  Z.type[i] = type;
  Z.mhp[i] = Z.hp[i] = type === 3 ? T.hp * G.diff : T.hp;
  Z.state[i] = active ? 1 : 0;
  Z.mode[i] = active ? 0 : 3;
  Z.ph[i] = SR.zombies() * TAU;
  Z.mt[i] = 0;
  Z.vr[i] = SR.zombies();
  Z.sc[i] = T.sc[0] + SR.zombies() * (T.sc[1] - T.sc[0]);
  Z.id[i] = Z.nextId++;
  Z.tgt[i] = -1;
  Z.think[i] = SR.zombies() * 0.3;
  Z.wakeT[i] = 0;
  Z.hitT[i] = -99;
  Z.wave[i] = wave;
  setTint(i * 3, type, 0.95 + SR.zombies() * 0.45);
  Z.px[i] = x;
  Z.pz[i] = z;
  Z.pyaw[i] = Z.yaw[i];
  Z.pph[i] = Z.ph[i];
  return i;
}

/** Remembers this step's pose for render interpolation; call at the start of every step. */
export function zKeepPrev(): void {
  for (let i = 0; i < Z.n; i++) {
    Z.px[i] = Z.x[i];
    Z.pz[i] = Z.z[i];
    Z.pyaw[i] = Z.yaw[i];
    Z.pph[i] = Z.ph[i];
  }
}

function setTint(k: number, type: ZType, v: number): void {
  if (type === 1) {
    Z.tint[k] = v * 1.15;
    Z.tint[k + 1] = v * 0.92;
    Z.tint[k + 2] = v * 0.9;
  } else if (type === 2) {
    Z.tint[k] = v * 1.05;
    Z.tint[k + 1] = v * 1.1;
    Z.tint[k + 2] = v * 0.85;
  } else {
    const g = SR.zombies() * 0.25;
    Z.tint[k] = v * (0.95 + g * 0.3);
    Z.tint[k + 1] = v * (1 + g * 0.2);
    Z.tint[k + 2] = v * (0.95 - g * 0.3);
  }
}

/** Swap-removes zombie i (the last one takes its index). */
export function zRemove(i: number): void {
  const j = --Z.n;
  if (i === j) return;
  for (const A of Z_ARR) A[i] = A[j];
  Z.tint.copyWithin(i * 3, j * 3, j * 3 + 3);
}

export function zIndexOf(id: number): number {
  for (let i = 0; i < Z.n; i++) if (Z.id[i] === id) return i;
  return -1;
}

// ---------------------------------------------------------------- spatial hash (2 m cells over the map)
const grid = createGridHash({ cell: 2, minX: -HALF, minZ: -HALF, cols: N / 2, rows: N / 2 });
/** Re-indexes zombie positions: at the start of every step (so a loaded save matches) and on zClear. */
export function zIndex(): void {
  grid.build(Z.n, Z.x, Z.z);
}
/** Calls fn(i, d2) for every zombie (any state) within r of (x, z). Skips indices >= Z.n (removed this step). */
export function zEach(x: number, z: number, r: number, fn: (i: number, d2: number) => void): void {
  grid.each(x, z, r, fn, Z.n);
}

// zNearestExcept scratch: one module-level visitor instead of a closure per query (hot path)
const near = { range: 0, skip: -1, best: -1, bd: 0 };
function nearVisit(i: number, d2: number): void {
  if (Z.state[i] === 2 || i === near.skip) return;
  const d = Math.sqrt(d2) - ZT[Z.type[i]].rad;
  if (d > near.range) return;
  const s = Z.state[i] === 0 ? d * 1.3 + 2 : d; // prefer awake zombies
  if (s < near.bd) {
    near.bd = s;
    near.best = i;
  }
}
/** Nearest living zombie within range of its body, dormant ones counted 30% farther; -1 if none. */
export function zNearest(x: number, z: number, range: number): number {
  return zNearestExcept(x, z, range, -1);
}
export function zNearestExcept(x: number, z: number, range: number, skip: number): number {
  near.range = range;
  near.skip = skip;
  near.best = -1;
  near.bd = Number.POSITIVE_INFINITY;
  zEach(x, z, range + 1.6, nearVisit);
  return near.best;
}

/** Distance from a point to the square of cell c. */
export function distToCell(x: number, z: number, c: number): number {
  const dx = Math.max(Math.abs(x - cx2w(c % N)) - 0.5, 0);
  const dz = Math.max(Math.abs(z - cx2w((c / N) | 0)) - 0.5, 0);
  return Math.hypot(dx, dz);
}

// ---------------------------------------------------------------- damage / waking
const wakeVisit = (j: number): void => {
  if (Z.state[j] === 0 && Z.wakeT[j] <= 0) Z.wakeT[j] = 0.25 + SR.zombies() * 1.2;
};
/** Wakes a dormant zombie and alarms its group (staggered). */
export function zWake(i: number): void {
  if (Z.state[i] !== 0) return;
  Z.state[i] = 1;
  Z.mode[i] = 0;
  Z.think[i] = 0;
  zEach(Z.x[i], Z.z[i], 8, wakeVisit);
  EV.emit(E.zombieWake, Z.x[i], 0, Z.z[i]);
}
/** Damages zombie i; returns whether it died. */
export function zDamage(i: number, dmg: number): boolean {
  if (i < 0 || i >= Z.n || Z.state[i] === 2) return false;
  const type = Z.type[i] as ZType;
  Z.hp[i] -= dmg;
  Z.hitT[i] = G.time;
  if (Z.state[i] === 0) zWake(i);
  EV.emit(E.zombieHit, Z.x[i], type === 3 ? 3.2 : 1.2 * Z.sc[i], Z.z[i], dmg, type);
  if (Z.hp[i] > 0) return false;
  zKill(i);
  return true;
}

const area = { r: 0, dmg: 0, k: 0, x: 0, z: 0 };
function areaVisit(i: number, d2: number): void {
  if (Z.state[i] === 2) return;
  if (Math.sqrt(d2) - ZT[Z.type[i]].rad > area.r) return;
  zDamage(i, area.dmg);
  area.k++;
}
/** Damages every living zombie whose body is within r of (x, z); returns how many were hit. */
export function zDamageArea(x: number, z: number, r: number, dmg: number): number {
  area.r = r;
  area.dmg = dmg;
  area.k = 0;
  zEach(x, z, r + 1.6, areaVisit);
  return area.k;
}
export function zKill(i: number): void {
  EV.emit(E.zombieDie, Z.x[i], 0, Z.z[i], 0, Z.type[i]);
  Z.state[i] = 2;
  Z.mode[i] = 2;
  Z.mt[i] = 0;
  Z.hp[i] = 0;
  G.kills++;
  if (Z.type[i] === 3) bossDied(Z.x[i], Z.z[i]);
}
