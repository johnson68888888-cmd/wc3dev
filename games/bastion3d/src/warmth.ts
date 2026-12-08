// Cold nights: on a snow biome map or in snow weather, soldiers slow down at night unless a fire is near (derived from
// the buildings and the fire grid, so nothing is saved).
import { BLD } from './buildings.ts';
import { COLD } from './data/weather-sim.ts';
import { bLit } from './detect.ts';
import { G } from './game-state.ts';
import { cellIdx, gFire, N } from './grid.ts';
import { Z } from './zombies.ts';

const R2 = COLD.warmR * COLD.warmR;
const CELLS = Math.ceil(COLD.warmR);

/** Whether the map is cold now: night on a snow biome or in snow weather. */
export const isCold = (): boolean => G.night && (G.map.biome === 'snow' || G.map.weather === 'snow');

const nearLit = (x: number, z: number): boolean => {
  for (const b of BLD) {
    const dx = b.x - x;
    const dz = b.z - z;
    if (b.alive && dx * dx + dz * dz <= R2 && bLit(b)) return true;
  }
  return false;
};

const nearFire = (x: number, z: number): boolean => {
  const c = cellIdx(x, z);
  if (c < 0) return false;
  const cx = c % N;
  const cz = (c / N) | 0;
  for (let iz = Math.max(0, cz - CELLS); iz <= Math.min(N - 1, cz + CELLS); iz++)
    for (let ix = Math.max(0, cx - CELLS); ix <= Math.min(N - 1, cx + CELLS); ix++)
      if (gFire[iz * N + ix] > 0 && (ix - cx) ** 2 + (iz - cz) ** 2 <= R2) return true;
  return false;
};

/** Whether (x, z) is within COLD.warmR of a lit building (a brazier, the command centre, a burning one) or a burning
 *  cell. */
export const isWarm = (x: number, z: number): boolean => nearLit(x, z) || nearFire(x, z);

/** Walking speed factor of a soldier at (x, z): COLD.spd when it is cold and no fire is near, else 1. */
export const coldSpeed = (x: number, z: number): number => (isCold() && !isWarm(x, z) ? COLD.spd : 1);

/** Walking speed factor of zombie row i: COLD.zSpd when it is cold and the zombie is not burning, else 1. (The boss
 *  walks in boss.ts and never asks.) */
export const zColdSpeed = (i: number): number => (isCold() && !(Z.burn[i] > 0) ? COLD.zSpd : 1);
