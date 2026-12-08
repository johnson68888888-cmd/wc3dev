// Fog of war: a coarse vision grid (VISION.cell m per cell) of explored and in-sight cells, stamped every
// VISION.step steps from the sight of living soldiers and buildings (lit ones keep theirs at night). Sim-side,
// deterministic and saved; the minimap and picking read it, sim rules (targeting) don't.
import { eachDiscCell } from '@wc3dev/rts/sim';
import { BLD } from './buildings.ts';
import { VISION } from './data/game.ts';
import { bLit } from './detect.ts';
import { G, sight } from './game-state.ts';
import { HALF, MAP, N } from './grid.ts';
import { SOL } from './units.ts';
import { Z } from './zombies.ts';

/** Vision cells per map edge; VNN = VN * VN. Replaced by visionReset (live bindings). */
export let VN = 0;
export let VNN = 0;
/** 1 where a soldier or building has ever seen the cell */
export let vExplored = new Uint8Array(0);
/** 1 where one sees it now (as of the last refresh) */
export let vVisible = new Uint8Array(0);

/** Bumped whenever vExplored / vVisible change (refresh, reset, load); views redraw on a new value. */
export let visionVer = 0;

const { cell: CELL_M, step: STEP } = VISION;

/** Fog of war is on for the map on the grid (off: everything counts as in sight). */
export const fogOn = (): boolean => MAP.fog !== 'off';

const see = (c: number): void => {
  vVisible[c] = 1;
  vExplored[c] = 1;
};

/** Marks the disc of `r` m around (x, z). Called a few hundred times per refresh, not per step. */
function stamp(x: number, z: number, r: number): void {
  const ix = Math.floor((x + HALF) / CELL_M);
  const iz = Math.floor((z + HALF) / CELL_M);
  eachDiscCell(VN, ix, iz, r / CELL_M, see);
}

/** Recomputes what is in sight now and adds it to what was explored. */
export function visionUpdate(): void {
  vVisible.fill(0);
  const f = sight();
  for (const s of SOL) if (s.alive) stamp(s.x, s.z, s.def.sight * f);
  for (const b of BLD) if (b.alive) stamp(b.x, b.z, bLit(b) ? b.def.sight : b.def.sight * f);
  visionVer++;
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
  }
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

export interface VisionSave {
  explored: Uint8Array;
  visible: Uint8Array;
}

export const visionSave = (): VisionSave => ({ explored: vExplored, visible: vVisible });

/** Restores a saved grid; the map must be on the grid already (useMap). */
export function visionLoad(s: VisionSave): void {
  visionReset();
  vExplored.set(s.explored);
  vVisible.set(s.visible);
  visionVer++;
}
