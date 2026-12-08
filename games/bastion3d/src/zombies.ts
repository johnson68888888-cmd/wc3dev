// Zombie horde (core packed store), spatial queries, damage and waking. No three / DOM.

import {
  createGridHash,
  createPacked,
  hypot,
  type Packed,
  type PackedSave,
  type PackedSchema,
  TAU,
} from '@wc3dev/core';
import { ANIM } from './anim-mode.ts';
import { bossDied } from './boss-state.ts';
import { type AtkType, dmgMul } from './data/damage.ts';
import { RANK_LOOT, ZOMBIE_LOOT } from './data/loot.ts';
import { TRIAL_RULES, TRIALS } from './data/trials.ts';
import { ARMOR_K } from './data/units.ts';
import { ZOMBIE, type ZombieType, ZT, ZTYPE } from './data/zombies.ts';
import { cloakHides } from './detect-state.ts';
import { E, EV } from './events.ts';
import { G, heroXp, ruleOn } from './game-state.ts';
import { cellX, cellZ, N } from './grid.ts';
import type { ZombieId } from './ids.ts';
import { lootRoll } from './loot.ts';
import { eliteDied, guardDied } from './rewards.ts';
import { runDealt, runKill } from './run-stats.ts';
import { SR } from './sim-rng.ts';

export const MAXZ = 4200;
/** Zombie type index into ZT (ZTYPE). */
export type ZType = (typeof ZTYPE)[keyof typeof ZTYPE];
/** Z.state values (Z.mode: ANIM). */
export const ZSTATE = { dormant: 0, active: 1, dying: 2 } as const;
const F = Float32Array;
const U8 = Uint8Array;
const I32 = Int32Array;
const Z_COLS = {
  x: F,
  z: F,
  vx: F,
  vz: F,
  yaw: F,
  hp: F,
  mhp: F,
  type: U8,
  state: U8,
  mode: U8,
  ph: F,
  mt: F,
  vr: F,
  sc: F,
  tint: [F, 3],
  id: I32,
  tgt: I32,
  think: F,
  wakeT: F,
  hitT: F,
  wave: U8,
  /** s left of each status (data/status.ts Z_STATUS) and its full time (HUD sweep; read only while left > 0) */
  stun: F,
  slow: F,
  burn: F,
  stunFull: F,
  slowFull: F,
  burnFull: F,
  /** s this zombie has been walking into blocked ground on an axis; past ZOMBIE.squeezeAfter it squeezes through */
  jam: F,
  /** neutral camp guard: camp index + 1 (0: none); rank: data/zombies.ts ZRANK (also indexes data/night.ts ELITE) */
  camp: U8,
  rank: U8,
  /** previous-step x / z / yaw / ph: the view interpolates between them and the current values */
  px: F,
  pz: F,
  pyaw: F,
  pph: F,
} as const satisfies PackedSchema;
export type ZSave = PackedSave<typeof Z_COLS>;
/** The horde: packed rows 0..Z.n-1. Add nothing to Z after its columns: V8 made it a dictionary (siege step 2×). */
export const Z: Packed<typeof Z_COLS> = createPacked(Z_COLS, MAXZ);
/** The next zombie id (ids are never reused). */
export const Z_IDS = { next: 1 };
/** Row of each zombie id, kept by zSpawn / zRemove / zReindexIds; stale for dead ids, so zRowOf checks Z.id. */
let rowById = new Int32Array(8192);
/** Counts, refreshed by zUpdate every step. */
export const ZS = { live: 0, active: 0, dormant: 0, byType: [0, 0, 0, 0] };

/** Removes every zombie and restarts ids (new game). */
export function zClear(): void {
  Z.clear();
  Z_IDS.next = 1;
  zIndex();
}

/** Adds a zombie; returns its index, or -1 when the store is full. */
export function zSpawn(type: ZType, x: number, z: number, active = true, wave = 0): number {
  const i = Z.add();
  if (i < 0) return -1;
  const T = ZT[type];
  Z.x[i] = x;
  Z.z[i] = z;
  Z.vx[i] = 0;
  Z.vz[i] = 0;
  Z.yaw[i] = SR.zombies() * TAU;
  Z.type[i] = type;
  const boss = type === ZTYPE.boss ? G.diff * (ruleOn('king') ? TRIAL_RULES.king.mul : 1) : 1;
  Z.mhp[i] = Z.hp[i] = T.hp * boss * (1 + TRIALS.hp * G.trial);
  Z.state[i] = active ? ZSTATE.active : ZSTATE.dormant;
  Z.mode[i] = active ? ANIM.move : ANIM.idle;
  Z.ph[i] = SR.zombies() * TAU;
  Z.mt[i] = 0;
  Z.vr[i] = SR.zombies();
  Z.sc[i] = T.sc[0] + SR.zombies() * (T.sc[1] - T.sc[0]);
  const id = Z_IDS.next++;
  if (id >= rowById.length) growIds(id);
  Z.id[i] = id;
  rowById[id] = i;
  Z.tgt[i] = -1;
  Z.think[i] = SR.zombies() * ZOMBIE.firstThink;
  Z.wakeT[i] = 0;
  Z.jam[i] = 0;
  Z.hitT[i] = -99;
  Z.wave[i] = wave;
  Z.stun[i] = Z.slow[i] = Z.burn[i] = 0;
  Z.camp[i] = 0;
  Z.rank[i] = 0;
  setTint(i * 3, T, ZOMBIE.shadeMin + SR.zombies() * (ZOMBIE.shadeMax - ZOMBIE.shadeMin));
  Z.px[i] = x;
  Z.pz[i] = z;
  Z.pyaw[i] = Z.yaw[i];
  Z.pph[i] = Z.ph[i];
  return i;
}

/** Remembers this step's pose for render interpolation; call at the start of every step. Copies whole columns (rows
 *  >= Z.n are never read): a subarray per column would allocate every step. */
export function zKeepPrev(): void {
  Z.px.set(Z.x);
  Z.pz.set(Z.z);
  Z.pyaw.set(Z.yaw);
  Z.pph.set(Z.ph);
}

function growIds(id: number): void {
  const a = new Int32Array(Math.max(rowById.length * 2, id + 1));
  a.set(rowById);
  rowById = a;
}
/** Rebuilds the id -> row index from Z (after a save is loaded into Z and Z_IDS). */
export function zReindexIds(): void {
  if (Z_IDS.next >= rowById.length) growIds(Z_IDS.next);
  for (let i = 0; i < Z.n; i++) rowById[Z.id[i]] = i;
}

function setTint(k: number, T: ZombieType, v: number): void {
  const g = T.tintVary ? SR.zombies() : 0;
  for (let c = 0; c < 3; c++) Z.tint[k + c] = v * (T.tint[c] + g * (T.tintVary?.[c] ?? 0));
}

/** Swap-removes zombie i (the last one takes its index). */
export function zRemove(i: number): void {
  const last = Z.n - 1;
  if (i !== last) rowById[Z.id[last]] = i;
  Z.remove(i);
}

/** Id of the zombie in row i (ids stay with a zombie when rows move). */
export const zId = (i: number): ZombieId => Z.id[i] as ZombieId;

/** Row of zombie `id` (last seen in `row`), -1 once it is gone: swap-removal moves the last row, so a held row is
 *  checked and, if it moved, looked up in the id index. */
export function zRowOf(id: number, row: number): number {
  if (row >= 0 && row < Z.n && Z.id[row] === id) return row;
  if (id <= 0 || id >= rowById.length) return -1;
  const r = rowById[id];
  return r < Z.n && Z.id[r] === id ? r : -1;
}

// ---------------------------------------------------------------- spatial hash (2 m cells over the map)
/** Largest zombie body radius (the boss): range queries widen by it to find every body that reaches in. */
export const MAX_RAD = Math.max(...ZT.map((t) => t.rad));
/** Per type: share of damage its armor lets through, odds a shot misses. */
const Z_TAKE = ZT.map((t: ZombieType) => 1 / (1 + (t.armor ?? 0) * ARMOR_K));
const Z_EVADE = ZT.map((t: ZombieType) => t.evade ?? 0);
const hashFor = (n: number) => createGridHash({ cell: 2, minX: -n / 2, minZ: -n / 2, cols: n / 2, rows: n / 2 });
let grid = hashFor(N);
let gridN = N;
/** Sizes the hash for the map on the grid (after genMap). */
export function zGridInit(): void {
  if (gridN === N) return;
  grid = hashFor(N);
  gridN = N;
}
/** Re-indexes zombie positions: at the start of every step (so a loaded save matches) and on zClear. */
export function zIndex(): void {
  grid.build(Z.n, Z.x, Z.z);
}
/** Calls fn(i, d2) for every zombie (any state) within r of (x, z). Skips indices >= Z.n (removed this step). */
export function zEach(x: number, z: number, r: number, fn: (i: number, d2: number) => void): void {
  grid.each(x, z, r, fn, Z.n);
}
/** Gathers zombies within r of (x, z) into zHits() / zHitD2() and returns the count (hot callers loop inline). */
export function zGather(x: number, z: number, r: number): number {
  return grid.gather(x, z, r, Z.n);
}
export const zHits = (): Int32Array => grid.hits;
export const zHitD2 = (): Float64Array => grid.hitD2;

// zNearestExcept scratch: one module-level visitor instead of a closure per query (hot path)
const near = { range: 0, skip: -1, best: -1, bd: 0, ok: null as ((i: number) => boolean) | null };
function nearVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || i === near.skip || cloakHides(Z.rank, Z.x, Z.z, i)) return;
  const d = Math.sqrt(d2) - ZT[Z.type[i]].rad;
  if (d > near.range) return;
  const s = Z.state[i] === ZSTATE.dormant ? d * ZOMBIE.dormantFar + ZOMBIE.dormantAdd : d;
  // the filter runs only for a candidate that beats the best so far: at most one ray per zombie per scan
  if (s < near.bd && (near.ok === null || near.ok(i))) {
    near.bd = s;
    near.best = i;
  }
}
/** Nearest targetable zombie (no undetected shade) in range of its body, dormant ones ranked farther; -1 if none. */
export const zNearest = (x: number, z: number, range: number): number => zNearestExcept(x, z, range, -1);
export const zNearestExcept = (x: number, z: number, range: number, skip: number): number =>
  zNearestWhere(x, z, range, skip, null);
/** zNearestExcept among the zombies `ok` accepts (null: all); `ok` must not call a zombie search itself. */
export function zNearestWhere(
  x: number,
  z: number,
  range: number,
  skip: number,
  ok: ((i: number) => boolean) | null,
): number {
  near.range = range;
  near.skip = skip;
  near.ok = ok;
  near.best = -1;
  near.bd = Number.POSITIVE_INFINITY;
  zEach(x, z, range + MAX_RAD, nearVisit);
  return near.best;
}

/** Distance from a point to the square of cell c. */
export function distToCell(x: number, z: number, c: number): number {
  const dx = Math.max(Math.abs(x - cellX(c)) - 0.5, 0);
  const dz = Math.max(Math.abs(z - cellZ(c)) - 0.5, 0);
  return hypot(dx, dz);
}

// ---------------------------------------------------------------- damage / waking
const wakeVisit = (j: number): void => {
  if (Z.state[j] === ZSTATE.dormant && Z.wakeT[j] <= 0) Z.wakeT[j] = ZOMBIE.alarmMin + SR.zombies() * ZOMBIE.alarmRand;
};
/** Wakes a dormant zombie and alarms its group (staggered). */
export function zWake(i: number): void {
  if (Z.state[i] !== ZSTATE.dormant) return;
  Z.state[i] = ZSTATE.active;
  Z.mode[i] = ANIM.move;
  Z.think[i] = 0;
  zEach(Z.x[i], Z.z[i], ZOMBIE.alarmR, wakeVisit);
  EV.emit(E.zombieWake, Z.x[i], 0, Z.z[i]);
}
/** A single-target shot at zombie i misses by its evasion odds (the zombies stream); a miss shows as 闪避. */
export function zDodges(i: number): boolean {
  const ev = Z_EVADE[Z.type[i]];
  if (ev <= 0 || SR.zombies() >= ev) return false;
  EV.emit(E.evaded, Z.x[i], ZT[Z.type[i]].hitY * Z.sc[i], Z.z[i]);
  return true;
}
/** Damages zombie i by an atk hit × its armor-type multiplier, cut by armor unless `spell`. Returns if it died. */
export function zDamage(i: number, raw: number, atk: AtkType, crit = false, spell = false): boolean {
  if (i < 0 || i >= Z.n || Z.state[i] === ZSTATE.dying) return false;
  const type = Z.type[i];
  const dmg = raw * dmgMul(atk, ZT[type].armorType) * (spell ? 1 : Z_TAKE[type]);
  Z.hp[i] -= dmg;
  runDealt(dmg);
  Z.hitT[i] = G.time;
  if (Z.state[i] === ZSTATE.dormant) zWake(i);
  EV.emit(crit ? E.zombieCrit : E.zombieHit, Z.x[i], ZT[type].hitY * Z.sc[i], Z.z[i], dmg, type);
  if (Z.hp[i] > 0) return false;
  zKill(i);
  return true;
}

const area = { r: 0, dmg: 0, k: 0, x: 0, z: 0, atk: 'normal' as AtkType };
function areaVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying) return;
  if (Math.sqrt(d2) - ZT[Z.type[i]].rad > area.r) return;
  zDamage(i, area.dmg, area.atk);
  area.k++;
}
/** Damages every living zombie whose body is within r of (x, z) by an atk hit; returns how many were hit. */
export function zDamageArea(x: number, z: number, r: number, dmg: number, atk: AtkType): number {
  area.r = r;
  area.dmg = dmg;
  area.atk = atk;
  area.k = 0;
  zEach(x, z, r + MAX_RAD, areaVisit);
  return area.k;
}
export function zKill(i: number): void {
  EV.emit(E.zombieDie, Z.x[i], 0, Z.z[i], 0, Z.type[i]);
  Z.state[i] = ZSTATE.dying;
  Z.mode[i] = ANIM.die;
  Z.mt[i] = Z.hp[i] = 0;
  runKill();
  const camp = Z.camp[i];
  const rank = Z.rank[i];
  heroXp(Z.x[i], Z.z[i], camp || rank ? Z.mhp[i] : ZT[Z.type[i]].hp);
  if (camp) guardDied(camp - 1);
  if (rank) eliteDied(rank, Z.x[i], Z.z[i]);
  if (Z.type[i] === ZTYPE.boss) bossDied(Z.x[i], Z.z[i]);
  lootRoll(RANK_LOOT[rank] ?? (camp ? 'camp' : ZOMBIE_LOOT[Z.type[i] as ZType]), Z.x[i], Z.z[i]);
}
