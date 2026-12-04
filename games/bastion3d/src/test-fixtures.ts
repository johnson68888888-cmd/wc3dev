// Helpers for the Node rule tests: a quiet fresh game, stepping, free spots near a point, wall rings.
import { TAU } from '@wc3dev/core';
import { type BLD, footprint, placeBuilding, placeCheck } from './buildings.js';
import { BDEF, type BuildingKey } from './data/buildings.ts';
import { EV } from './events.ts';
import { computeFlow, nearestFree } from './flow.ts';
import { G, newGame } from './game.js';
import { cellIdx, cx2w, gBlock, HALF, N } from './grid.ts';
import { simStep } from './sim.ts';
import { SOL } from './units.js';
import { Z } from './zombies.ts';

export type Building = (typeof BLD)[number];
const STEP = 0.05;

/** New game without dormant zombies or waves, rich enough to build anything. */
export function freshGame(noSoldiers = false): void {
  newGame(1);
  Z.n = 0;
  G.nextWave = 1e9;
  G.gold = 5000;
  G.wood = 5000;
  if (noSoldiers) for (const s of SOL) s.alive = false;
  computeFlow();
}

/** Steps the sim for `sec` seconds, or until `until()` holds. Returns whether it held. `view` runs after each step. */
export function runSim(sec: number, until?: () => boolean, view?: (dt: number) => void): boolean {
  for (let t = 0; t < sec; t += STEP) {
    simStep(STEP);
    view?.(STEP);
    EV.clear();
    if (until?.()) return true;
  }
  return !!until?.();
}

/** The free cell centre nearest to (x, z). */
export function freeNear(x: number, z: number): [number, number] {
  const c = cellIdx(x, z);
  if (c >= 0 && gBlock[c] === 0) return [x, z];
  const f = nearestFree(c);
  return f >= 0 ? [cx2w(f % N), cx2w((f / N) | 0)] : [x, z];
}

/** A footprint centre near (x, z) whose cells are all free (ignores territory). */
export function freeNearFp(key: BuildingKey, x: number, z: number): [number, number] {
  const def = BDEF[key];
  for (let r = 0; r < 8; r += 0.5)
    for (let a = 0; a < TAU; a += 0.4) {
      const fp = footprint(def, x + Math.cos(a) * r, z + Math.sin(a) * r);
      if (fp.cells.every((c: number) => c >= 0 && gBlock[c] === 0)) return [fp.cx, fp.cz];
    }
  return [x, z];
}

/** A legal spot (territory, free, affordable) on rings around the camp. */
export function findSpot(key: BuildingKey, r0 = 6): [number, number] {
  const def = BDEF[key];
  for (let r = r0; r < 22; r += 1)
    for (let a = 0; a < TAU; a += 0.25) {
      const fp = footprint(def, Math.cos(a) * r, Math.sin(a) * r);
      if (!placeCheck(def, fp)) return [fp.cx, fp.cz];
    }
  throw new Error(`no spot for ${key}`);
}

/** Finished walls on the border of a cell rectangle (inclusive), skipping occupied cells and `gap` cells. */
export function wallRing(
  key: 'wall' | 'swall',
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  gap?: (x: number, z: number) => boolean,
): Building[] {
  const out: Building[] = [];
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
      if (gap?.(x, z)) continue;
      if (gBlock[z * N + x] !== 0) continue;
      out.push(placeBuilding(key, x - HALF + 0.5, z - HALF + 0.5, true));
    }
  return out;
}

/** Zombies alive and not dead (state < 2). */
export function liveZombies(): number {
  let n = 0;
  for (let i = 0; i < Z.n; i++) if (Z.state[i] < 2) n++;
  return n;
}
