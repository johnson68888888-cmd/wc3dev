// Shot line of sight: towers, ballistas, catapults, garrisons and soldiers only pick targets they have a clear line to
// (vision.ts clearLine), so a zombie behind cliffs, trees or a foreign building is skipped for the next candidate.
// Reach grows from high ground (high-range.ts).
import { hypot } from '@wc3dev/core';
import { ZT } from './data/zombies.ts';
import { groundY } from './heights.ts';
import { MAX_RANGE_MUL, rangeMul } from './high-range.ts';
import { clearLine } from './vision.ts';
import { zNearestExcept } from './z-nearest.ts';
import { Z } from './zombies.ts';

// scratch for the filter below: one module-level function instead of a closure per scan (hot path)
let ox = 0;
let oz = 0;
let oy = 0;
let oRange = 0;
let oOwn = -2;
let oMin = 0;
const clearTo = (i: number): boolean => {
  const d = hypot(Z.x[i] - ox, Z.z[i] - oz) - ZT[Z.type[i]].rad;
  return d >= oMin && d <= oRange * rangeMul(oy - groundY(Z.x[i], Z.z[i])) && clearLine(ox, oz, Z.x[i], Z.z[i], oOwn);
};

/** Zombie row i is within `range` (before height) of a shooter at (x, z), measured to its body. */
export const zInReach = (x: number, z: number, range: number, i: number): boolean =>
  hypot(Z.x[i] - x, Z.z[i] - z) - ZT[Z.type[i]].rad <= range * rangeMul(groundY(x, z) - groundY(Z.x[i], Z.z[i]));

/**
 * zNearestExcept among the zombies a shooter at (x, z) can hit within `range` (scaled by height) and not nearer than
 * `min` (catapult); `own`: id of the shooter's building (-2: none).
 */
export function zNearestClear(x: number, z: number, range: number, skip: number, own = -2, min = 0): number {
  ox = x;
  oz = z;
  oy = groundY(x, z);
  oRange = range;
  oOwn = own;
  oMin = min;
  return zNearestExcept(x, z, range * MAX_RANGE_MUL, skip, clearTo);
}

/** A shooter at (x, z) has a clear line to zombie row i. */
export function zShotClear(x: number, z: number, i: number, own = -2): boolean {
  return clearLine(x, z, Z.x[i], Z.z[i], own);
}
