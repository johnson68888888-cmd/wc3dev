// Fog of war (saved, deterministic; minimap and picking read it, targeting doesn't): VISION.cell m cells explored / in
// sight, stamped every VISION.step steps by soldiers, buildings (lit ones keep night sight) and burning hero patches.
import { eachDiscCell } from '@wc3dev/rts/sim';
import { BLD } from '../buildings/buildings.ts';
import { bLit } from '../buildings/detect.ts';
import { HIGH_GROUND } from '../data/damage.ts';
import { VISION } from '../data/game.ts';
import { eachBurningPatch } from '../fire/fire-spread.ts';
import { eachSiteSight } from '../scenario/layer-gen.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G, sight } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import { CELL, gBld, gBlock, gLevel, HALF, LAYOUT, MAP, N } from './grid.ts';
import { GY, groundYIdx } from './heights.ts';

/** Vision cells per map edge; VNN = VN * VN. Replaced by visionReset (live bindings). */
export let VN = 0;
export let VNN = 0;
/** 1 where a soldier or building has ever seen the cell; vVisible: seen as of the last refresh. */
export let vExplored = new Uint8Array(0);
export let vVisible = new Uint8Array(0);
/** Bumped whenever vExplored / vVisible change (refresh, reset, load); views redraw on a new value. */
export let visionVer = 0;
const { cell: CELL_M, step: STEP, fireLight: FIRE_LIGHT } = VISION;
/** Fog of war is on for the map on the grid (off during pre-founding base selection or when MAP.fog === 'off'). */
export const fogOn = (): boolean => MAP.fog !== 'off' && G.founded;
let grew = false;

const see = (c: number): void => {
  vVisible[c] = 1;
  grew ||= vExplored[c] === 0;
  vExplored[c] = 1;
};

// Line of sight: the ray from a source to a vision cell centre is sampled every RAY_STEP m on the 1 m grid and stops
// at a tree / building cell or a cliff cell above the source's level. The source's surroundings and the target's own
// cell never block, so one sees the face of a wall and walks out of a forest.
// Shots (clearLine, shotCellBlocked) use the same cells, except that walls (a palisade is shot over) don't block them
// and a high-ground shooter shoots over trees.
const RAY_STEP = 0.5;
const NEAR = 1.5;
const { tree: TREE, building: BUILDING, cliff: CLIFF } = CELL;
/** ray scratch in a typed array: a module-level double written per call is a heap number each time */
const RAY = new Float64Array(6);
const [SX, SZ, RDX, RDZ, TX, TZ] = [0, 1, 2, 3, 4, 5] as const;
let sLevel = 0;
const NO_OWN = -2;
/** building id whose footprint never blocks its own sight, NO_OWN for a soldier */
let sOwn = NO_OWN;
/** the ray is a shot's: walls don't block it */
let sShot = false;
/** the shot's source stands high above its target: trees don't block it */
let sHigh = false;

/** Whether the grid cell c blocks the current ray. */
function blocks(c: number): boolean {
  const k = gBlock[c];
  if (k === TREE) return !sHigh;
  if (k === BUILDING) return gBld[c] !== sOwn && !(sShot && BLD[gBld[c]]?.def.wall === true);
  return k === CLIFF && gLevel[c] > sLevel;
}

/** Nothing between (sx, sz) and the point (sx, sz) + (rdx, rdz) blocks the ray. No arguments, so no double crosses
 *  the call (docs/rules/performance.md). */
function march(): boolean {
  const sx = RAY[SX];
  const sz = RAY[SZ];
  const rdx = RAY[RDX];
  const rdz = RAY[RDZ];
  const d = Math.sqrt(rdx * rdx + rdz * rdz);
  const goal = Math.floor(sz + rdz + HALF) * N + Math.floor(sx + rdx + HALF);
  const n = Math.ceil(d / RAY_STEP);
  for (let i = Math.ceil(NEAR / RAY_STEP); i < n; i++) {
    const t = (i * RAY_STEP) / d;
    const ix = Math.floor(sx + rdx * t + HALF);
    const iz = Math.floor(sz + rdz * t + HALF);
    if (ix < 0 || iz < 0 || ix >= N || iz >= N) return false;
    const c = iz * N + ix;
    if (c !== goal && blocks(c)) return false;
  }
  return true;
}

/** Nothing between the current source and the centre of vision cell vc blocks the view. */
function clearTo(vc: number): boolean {
  RAY[RDX] = ((vc % VN) + 0.5) * CELL_M - HALF - RAY[SX];
  RAY[RDZ] = (((vc / VN) | 0) + 0.5) * CELL_M - HALF - RAY[SZ];
  return march();
}

/** A shooter at (x0, z0) has a clear line for a shot to (x1, z1): no cliff above its level, foreign non-wall building
 *  or (unless it stands high above the target, highGroundMul) tree between. `own`: id of the shooter's building. */
export function clearLine(x0: number, z0: number, x1: number, z1: number, own = NO_OWN): boolean {
  RAY[SX] = x0;
  RAY[SZ] = z0;
  RAY[RDX] = x1 - x0;
  RAY[RDZ] = z1 - z0;
  return shotRay(own);
}

/** clearLine from the point (src[xi], src[zi]) to (tx[ti], tz[ti]): hot callers pass arrays and indices, no doubles. */
export function clearLineIdx(
  src: ArrayLike<number>,
  xi: number,
  zi: number,
  tx: ArrayLike<number>,
  tz: ArrayLike<number>,
  ti: number,
  own: number,
): boolean {
  RAY[SX] = src[xi] as number;
  RAY[SZ] = src[zi] as number;
  RAY[RDX] = (tx[ti] as number) - (src[xi] as number);
  RAY[RDZ] = (tz[ti] as number) - (src[zi] as number);
  return shotRay(own);
}

/** The shot along RAY from its source: sets the shot's level and height, then marches. */
function shotRay(own: number): boolean {
  const x0 = RAY[SX];
  const z0 = RAY[SZ];
  const g = Math.floor(z0 + HALF) * N + Math.floor(x0 + HALF);
  sOwn = own;
  sLevel = g >= 0 && g < N * N ? gLevel[g] : 0;
  sShot = true;
  RAY[TX] = x0 + RAY[RDX];
  RAY[TZ] = z0 + RAY[RDZ];
  groundYIdx(RAY, SX, RAY, SZ);
  groundYIdx(RAY, TX, RAY, TZ, 1);
  sHigh = GY[0] - GY[1] >= HIGH_GROUND.diff;
  return march();
}

/** Whether grid cell c stops a shot fired from cell c0; `high`: the shooter ignores trees. For a flying projectile
 *  (ints only, nothing boxed); the caller leaves out the cells near the shooter and the target's own. */
export function shotCellBlocked(c: number, c0: number, high: boolean): boolean {
  sOwn = gBld[c0];
  sLevel = gLevel[c0];
  sShot = true;
  sHigh = high;
  return blocks(c);
}

const seeLos = (c: number): void => {
  if (!vVisible[c] && clearTo(c)) see(c);
};

/** Marks the vision cells within `r` m of (x, z) that the source at (x, z) has a clear line to. Called a few hundred
 *  times per refresh, not per step. */
function stamp(x: number, z: number, r: number, own: number): void {
  const ix = Math.floor((x + HALF) / CELL_M);
  const iz = Math.floor((z + HALF) / CELL_M);
  const g = Math.floor(z + HALF) * N + Math.floor(x + HALF);
  RAY[SX] = x;
  RAY[SZ] = z;
  sOwn = own;
  sLevel = g >= 0 && g < N * N ? gLevel[g] : 0;
  sShot = false;
  sHigh = false;
  eachDiscCell(VN, ix, iz, r / CELL_M, seeLos);
}

// Buildings rarely change, soldiers move: the building discs live in a cached base layer, rebuilt when the layout
// (LAYOUT.ver: blocking cells), the map, the grid size or any building's sight radius (night, fire, finished) differs.
let base = new Uint8Array(0);
let baseValid = false;
let baseLayout = -1;
let baseMap = -1;
let baseRad = new Float64Array(0);
let prevVis = new Uint8Array(0);

/** Stores each building's sight radius (0: gone or not the player's side) in baseRad; true when any changed. */
function radiiChanged(f: number): boolean {
  if (baseRad.length < BLD.length) baseRad = new Float64Array(BLD.length * 2);
  let diff = false;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    const r = b.alive && isAlly(HUMAN, b.f) ? (bLit(b) ? b.def.sight : b.def.sight * f) : 0;
    diff ||= baseRad[i] !== r;
    baseRad[i] = r;
  }
  return diff;
}

/** Forgets the cached building layer, so the next refresh stamps every building again. */
export function visionDropBase(): void {
  baseValid = false;
}

/** Rebuilds the building layer when stale, then copies it into the visible grid. */
function stampBuildings(f: number): void {
  const stale = radiiChanged(f) || !baseValid || baseLayout !== LAYOUT.ver || baseMap !== LAYOUT.mapVer;
  if (!stale) {
    vVisible.set(base);
    return;
  }
  vVisible.fill(0);
  for (let k = 0; k < BLD.length; k++) {
    const r = baseRad[k] as number;
    if (r > 0) stamp(BLD[k].x, BLD[k].z, r, k);
  }
  base.set(vVisible);
  baseValid = true;
  baseLayout = LAYOUT.ver;
  baseMap = LAYOUT.mapVer;
}

/** Burning ground lights its surroundings like a lit building, day and night. */
const stampFire = (p: { x: number; z: number; r: number }): void => stamp(p.x, p.z, p.r + FIRE_LIGHT, NO_OWN);
/** Recomputes what is in sight now and adds it to what was explored; visionVer moves only if either grid changed. */
export function visionUpdate(): void {
  prevVis.set(vVisible);
  grew = false;
  const f = sight();
  stampBuildings(f);
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (s.alive && isAlly(HUMAN, s.f)) stamp(s.x, s.z, s.def.sight * f, NO_OWN);
  }
  eachBurningPatch(stampFire);
  eachSiteSight((x, z, r) => stamp(x, z, r, NO_OWN));
  let diff = grew;
  for (let c = 0; c < VNN && !diff; c++) diff = vVisible[c] !== prevVis[c];
  if (diff) visionVer++;
}

/** System: refreshes the grid every VISION.step steps while fog of war is on. */
export function visionStep(): void {
  if (G.step % STEP === 0 && fogOn()) visionUpdate();
}

/** Sizes the grid for the map on the grid and clears it (nothing explored). */
export function visionReset(): void {
  VN = Math.ceil(N / CELL_M);
  VNN = VN * VN;
  if (vExplored.length !== VNN) {
    vExplored = new Uint8Array(VNN);
    vVisible = new Uint8Array(VNN);
    base = new Uint8Array(VNN);
    prevVis = new Uint8Array(VNN);
  }
  baseValid = false;
  vExplored.fill(0);
  vVisible.fill(0);
  visionVer++;
}

/** Vision cell of world point (x, z), -1 off the map. */
function visionCell(x: number, z: number): number {
  const ix = Math.floor((x + HALF) / CELL_M);
  const iz = Math.floor((z + HALF) / CELL_M);
  return ix < 0 || iz < 0 || ix >= VN || iz >= VN ? -1 : iz * VN + ix;
}

/** World point (x, z) is in sight now (always with fog of war off). */
export function inSight(x: number, z: number): boolean {
  if (!fogOn()) return true;
  const c = visionCell(x, z);
  return c >= 0 && vVisible[c] === 1;
}

/** World point (x, z) has been seen at some time (always with fog of war off). */
export function explored(x: number, z: number): boolean {
  if (!fogOn()) return true;
  const c = visionCell(x, z);
  return c >= 0 && vExplored[c] === 1;
}

/** Zombie row i stands in sight. */
export const zInSight = (i: number): boolean => inSight(Z.x[i], Z.z[i]);

/** The 3D view skips zombie row i (corpses and the boss included): fog is on and it stands out of sight. */
export const zHiddenByFog = (i: number): boolean => !zInSight(i);

/** Fog of war is on this frame: read once per frame, then test rows with zHiddenByFogFast. */
export const zFogFrame = (): boolean => fogOn();

/** zHiddenByFog for a caller that has checked zFogFrame() (fog on): skips the per-row fog check. */
export function zHiddenByFogFast(i: number): boolean {
  const c = visionCell(Z.x[i], Z.z[i]);
  return c < 0 || vVisible[c] !== 1;
}

export interface VisionSave {
  explored: Uint8Array;
  visible: Uint8Array;
}

export const visionSave = (): VisionSave => ({ explored: vExplored.slice(), visible: vVisible.slice() });

/** Restores a saved grid; the map must be on the grid already (useMap). */
export function visionLoad(s: VisionSave): void {
  visionReset();
  vExplored.set(s.explored);
  vVisible.set(s.visible);
  visionVer++;
}
