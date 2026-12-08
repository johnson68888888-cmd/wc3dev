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
import { CAMPS } from './data/camps.ts';
import { RANK_LOOT, ZOMBIE_LOOT } from './data/loot.ts';
import { ELITE, ELITE_TINT, NIGHT } from './data/night.ts';
import { TRIAL_RULES, TRIALS } from './data/trials.ts';
import { ARMOR_K } from './data/units.ts';
import { ZOMBIE, type ZombieType, ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { G, heroXp, ruleOn } from './game-state.ts';
import { cellX, cellZ, N } from './grid.ts';
import type { ZombieId } from './ids.ts';
import { lootRoll } from './loot.ts';
import { eliteDied, guardDied } from './rewards.ts';
import { SR } from './sim-rng.ts';

export const MAXZ = 4200;
/** Zombie type index into ZT (ZTYPE). */
export type ZType = (typeof ZTYPE)[keyof typeof ZTYPE];
/** Z.state values. */
export const ZSTATE = { dormant: 0, active: 1, dying: 2 } as const;
const F = Float32Array;
const U8 = Uint8Array;
const I32 = Int32Array;
/** state: ZSTATE; mode: ANIM */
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
  /** s left stunned (stands still) / slowed (data/skills.ts flare) by the hero's skills */
  stun: F,
  slow: F,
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
/** The horde: packed rows 0..Z.n-1. Nothing else is added to Z: one more property after its columns turned it into
 *  a dictionary-mode object in V8 (every column load slower: the siege step twice as long). */
export const Z: Packed<typeof Z_COLS> = createPacked(Z_COLS, MAXZ);
/** The next zombie id (ids are never reused). */
export const Z_IDS = { next: 1 };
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
  Z.id[i] = Z_IDS.next++;
  Z.tgt[i] = -1;
  Z.think[i] = SR.zombies() * ZOMBIE.firstThink;
  Z.wakeT[i] = 0;
  Z.jam[i] = 0;
  Z.hitT[i] = -99;
  Z.wave[i] = wave;
  Z.stun[i] = 0;
  Z.slow[i] = 0;
  Z.camp[i] = 0;
  Z.rank[i] = 0;
  setTint(i * 3, T, ZOMBIE.shadeMin + SR.zombies() * (ZOMBIE.shadeMax - ZOMBIE.shadeMin));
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

function setTint(k: number, T: ZombieType, v: number): void {
  const g = T.tintVary ? SR.zombies() : 0;
  for (let c = 0; c < 3; c++) Z.tint[k + c] = v * (T.tint[c] + g * (T.tintVary?.[c] ?? 0));
}

/** Swap-removes zombie i (the last one takes its index). */
export function zRemove(i: number): void {
  Z.remove(i);
}

/** Id of the zombie in row i (ids stay with a zombie when rows move). */
export const zId = (i: number): ZombieId => Z.id[i] as ZombieId;

/** Row of zombie `id`, last seen in `row`: swap-removal moves the last row, so check it and search only if it moved. */
export function zRowOf(id: number, row: number): number {
  if (row >= 0 && row < Z.n && Z.id[row] === id) return row;
  if (id > 0) for (let i = 0; i < Z.n; i++) if (Z.id[i] === id) return i;
  return -1;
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
const near = { range: 0, skip: -1, best: -1, bd: 0 };
function nearVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || i === near.skip) return;
  const d = Math.sqrt(d2) - ZT[Z.type[i]].rad;
  if (d > near.range) return;
  const s = Z.state[i] === ZSTATE.dormant ? d * ZOMBIE.dormantFar + ZOMBIE.dormantAdd : d;
  if (s < near.bd) {
    near.bd = s;
    near.best = i;
  }
}
/** Nearest living zombie within range of its body, dormant ones ranked farther (ZOMBIE.dormantFar); -1 if none. */
export function zNearest(x: number, z: number, range: number): number {
  return zNearestExcept(x, z, range, -1);
}
export function zNearestExcept(x: number, z: number, range: number, skip: number): number {
  near.range = range;
  near.skip = skip;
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
/** Damages zombie i by dmg, cut by its armor unless `spell` (hero skills ignore armor, WC3); `crit`: a critical
 *  shot, shown as one. Returns whether it died. */
export function zDamage(i: number, raw: number, crit = false, spell = false): boolean {
  if (i < 0 || i >= Z.n || Z.state[i] === ZSTATE.dying) return false;
  const type = Z.type[i];
  const dmg = spell ? raw : raw * Z_TAKE[type];
  Z.hp[i] -= dmg;
  Z.hitT[i] = G.time;
  if (Z.state[i] === ZSTATE.dormant) zWake(i);
  EV.emit(crit ? E.zombieCrit : E.zombieHit, Z.x[i], ZT[type].hitY * Z.sc[i], Z.z[i], dmg, type);
  if (Z.hp[i] > 0) return false;
  zKill(i);
  return true;
}

const area = { r: 0, dmg: 0, k: 0, x: 0, z: 0 };
function areaVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying) return;
  if (Math.sqrt(d2) - ZT[Z.type[i]].rad > area.r) return;
  zDamage(i, area.dmg);
  area.k++;
}
/** Damages every living zombie whose body is within r of (x, z); returns how many were hit. */
export function zDamageArea(x: number, z: number, r: number, dmg: number): number {
  area.r = r;
  area.dmg = dmg;
  area.k = 0;
  zEach(x, z, r + MAX_RAD, areaVisit);
  return area.k;
}
export function zKill(i: number): void {
  EV.emit(E.zombieDie, Z.x[i], 0, Z.z[i], 0, Z.type[i]);
  Z.state[i] = ZSTATE.dying;
  Z.mode[i] = ANIM.die;
  Z.mt[i] = 0;
  Z.hp[i] = 0;
  G.kills++;
  const camp = Z.camp[i];
  const rank = Z.rank[i];
  heroXp(Z.x[i], Z.z[i], camp || rank ? Z.mhp[i] : ZT[Z.type[i]].hp);
  if (camp) guardDied(camp - 1);
  if (rank) eliteDied(rank, Z.x[i], Z.z[i]);
  if (Z.type[i] === ZTYPE.boss) bossDied(Z.x[i], Z.z[i]);
  lootRoll(RANK_LOOT[rank] ?? (camp ? 'camp' : ZOMBIE_LOOT[Z.type[i] as ZType]), Z.x[i], Z.z[i]);
}

/** Makes zombie i tougher: hp × hpMul (full health), drawn × sc; elites are tinted toward red. */
export function zEmpower(i: number, hpMul: number, sc: number, red: boolean): void {
  Z.mhp[i] = Z.hp[i] = Z.mhp[i] * hpMul;
  Z.sc[i] *= sc;
  if (!red) return;
  Z.tint[i * 3] *= ELITE_TINT[0];
  Z.tint[i * 3 + 1] *= ELITE_TINT[1];
  Z.tint[i * 3 + 2] *= ELITE_TINT[2];
}

/** Hit multiplier of zombie i: its elite kind (rank) or camp tier, then night. */
export function zPow(i: number): number {
  const e = ELITE[Z.rank[i]];
  const c = Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  const p = e ? e.pow : c ? CAMPS.tiers[c.tier].pow : 1;
  return G.night ? p * NIGHT.dmg : p;
}
