// Zombie horde (core packed store), spatial queries and waking (damage: zombie-damage.ts). No three / DOM.

import { createPacked, hypot, type Packed, type PackedSave, type PackedSchema, TAU } from '@wc3dev/core';
import { OverlapKernel } from '@wc3dev/kernels';
import { hordeRefined } from '../ai/horde-economy.ts';
import { hostType } from '../data/legion.ts';
import { lordOf } from '../data/lords.ts';
import { TRIAL_RULES, TRIALS } from '../data/trials.ts';
import { ZOMBIE, type ZombieType, ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { FLOW_F } from '../sim/faction.ts';
import { G, ruleOn } from '../sim/game-state.ts';
import type { ZombieId } from '../sim/ids.ts';
import { SR } from '../sim/sim-rng.ts';
import { cellX, cellZ, N } from '../world/grid.ts';
import { BURST } from './bloat-state.ts';
import { volleyWindow } from './volley.ts';
import { waveHp } from './wave-growth.ts';

/** Space for ten thousand active attackers alongside sleeping camps, neutral guards and fading corpses. */
export const MAXZ = 16_384;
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
  host: U8,
  duty: U8,
  state: U8,
  mode: U8,
  ph: F,
  mt: F,
  vr: F,
  sc: F,
  tint: [F, 3],
  id: I32,
  tgt: I32, // soldier slot, -1 when idle, or -2 minus the building id for a ranged siege cast
  think: F,
  wakeT: F,
  hitT: F,
  decayUntil: F, // recent Death Aura hit, even outside the usual sight radius
  wave: I32,
  /** wave growth level (zombies/wave-growth.ts): its wave, else the wave under way when it appeared; 0 for the king */
  lvl: I32,
  /** s left of each status (data/status.ts Z_STATUS) and its full time (HUD sweep; read only while left > 0) */
  stun: F,
  winter: F,
  rage: F, // a hunter's howl drives it on until then
  slow: F,
  slowK: F,
  burn: F,
  stunFull: F,
  slowFull: F,
  burnFull: F,
  /** s this zombie has been walking into blocked ground on an axis; past ZOMBIE.squeezeAfter it squeezes through */
  jam: F,
  /** its faction (data/factions.ts): the flow faction's crowd unless a camp's (zombies/camps.ts) */
  f: U8,
  /** neutral camp guard: camp index + 1 (0: none); rank: data/zombies.ts ZRANK (also indexes data/night.ts ELITE) */
  camp: U8,
  rank: U8,
  cast: F,
  /** the horde commander's squad: slot + 1 (0: none; zombies/squads.ts) */
  sq: Uint16Array,
  /** previous-step x / z / yaw / ph: the view interpolates between them and the current values */
  px: F,
  pz: F,
  pyaw: F,
  pph: F,
} as const satisfies PackedSchema;
export type ZSave = PackedSave<typeof Z_COLS>;
/** The horde: packed rows 0..Z.n-1. Add nothing to Z after its columns: V8 made it a dictionary (siege step 2×). */
export const Z: Packed<typeof Z_COLS> = createPacked(Z_COLS, MAXZ);
/** The King, the Father and the field bosses have their own boss mechanics. */
export const zBoss = (i: number): boolean =>
  Z.type[i] === ZTYPE.boss || Z.rank[i] === ZRANK.father || !!lordOf(Z.rank[i]) || !!hostType(Z.host[i])?.boss;
/** The next zombie id (ids are never reused). */
export const Z_IDS = { next: 1 };
/** Row of each zombie id, kept by zSpawn / zRemove / zReindexIds; stale for dead ids, so zRowOf checks Z.id. */
let rowById = new Int32Array(8192);
/** Counts, refreshed by zUpdate every step and by zCount when a game starts or loads. */
export const ZS = { live: 0, active: 0, dormant: 0, byType: [0, 0, 0, 0] };

/** Removes every zombie and restarts ids (new game). */
export function zClear(): void {
  Z.clear();
  G.cohorts = {};
  Z_IDS.next = 1;
  BURST.n = 0;
  zIndex();
  zCount();
}

/** Counts the horde now: a game that starts or loads paused shows its own count, not the last game's. */
export function zCount(): void {
  ZS.live = 0;
  ZS.active = 0;
  ZS.dormant = 0;
  ZS.byType.fill(0);
  for (let i = 0; i < Z.n; i++) {
    const st = Z.state[i];
    if (st === ZSTATE.dying) continue;
    ZS.live++;
    ZS.byType[Z.type[i]]++;
    if (st === ZSTATE.dormant) ZS.dormant++;
    else ZS.active++;
  }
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
  Z.host[i] = 0;
  Z.duty[i] = 0;
  const boss = type === ZTYPE.boss ? G.diff * (ruleOn('king') ? TRIAL_RULES.king.mul : 1) : 1;
  const lvl = type === ZTYPE.boss ? 0 : wave > 0 ? wave : G.wave;
  Z.lvl[i] = lvl;
  Z.mhp[i] = Z.hp[i] = T.hp * boss * waveHp(lvl) * (1 + TRIALS.hp * G.trial) * G.rules.zombieHp;
  Z.mhp[i] = Z.hp[i] *= hordeRefined(FLOW_F, 'armor');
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
  Z.decayUntil[i] = Z.rage[i] = 0;
  Z.wave[i] = wave;
  Z.slowK[i] = 0;
  Z.stun[i] = Z.slow[i] = Z.burn[i] = 0;
  Z.f[i] = FLOW_F;
  Z.camp[i] = 0;
  Z.winter[i] = 0;
  Z.cast[i] = 0;
  Z.rank[i] = 0;
  Z.sq[i] = 0;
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
  if (Z.host[i]) delete G.cohorts[Z.id[i]];
  const last = Z.n - 1;
  if (i !== last) rowById[Z.id[last]] = i;
  volleyWindow(false);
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
/** Largest small-zombie radius. The boss shoves its own way through instead of widening every query. */
export const SEP_R = Math.max(ZT[ZTYPE.walker].rad, ZT[ZTYPE.runner].rad, ZT[ZTYPE.fat].rad);
const hashFor = (n: number) =>
  new OverlapKernel({ cell: 2, minX: -n / 2, minZ: -n / 2, cols: n / 2, rows: n / 2 }, MAXZ, SEP_R, n);
export let crowd = hashFor(N);
/** Allocate only at map load and before flowInit, as this may replace the wasm memory. */
export function zGridInit(): void {
  if (crowd.o.cols === N / 2) return;
  crowd.free();
  crowd = hashFor(N);
}
/** Index the current positions for gathers and the crowd's overlap pass. */
export function zIndex(): void {
  volleyWindow(false);
  crowd.build(Z.n, Z.x, Z.z);
}
/** Calls fn(i, d2) for every zombie (any state) within r of (x, z). Skips indices >= Z.n (removed this step). */
export function zEach(x: number, z: number, r: number, fn: (i: number, d2: number) => void): void {
  crowd.each(x, z, r, fn, Z.n);
}
/** Gathers zombies within r of (x, z) into zHits() / zHitD2() and returns the count (hot callers loop inline). */
export function zGather(x: number, z: number, r: number): number {
  return crowd.gather(x, z, r, Z.n);
}
export const zHits = (): Int32Array => crowd.hits;
export const zHitD2 = (): Float64Array => crowd.hitD2;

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
export function zWake(i: number, relay = true): void {
  if (Z.state[i] !== ZSTATE.dormant) return;
  Z.state[i] = ZSTATE.active;
  Z.mode[i] = ANIM.move;
  Z.think[i] = 0;
  Z.wakeT[i] = 0;
  // A delayed camp alarm must not reawaken the guard that raised it and has already gone back to sleep.
  if (relay) zEach(Z.x[i], Z.z[i], ZOMBIE.alarmR, wakeVisit);
  EV.emit(E.zombieWake, Z.x[i], 0, Z.z[i], Z.rank[i], Z.type[i]);
}
