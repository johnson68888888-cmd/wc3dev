// Shot line of sight: towers, ballistas, garrisons and soldiers only pick targets they have a clear line to
// (vision.ts clearLine), so a zombie behind cliffs, trees or a foreign building is skipped for the next candidate.
import { clearLine } from './vision.ts';
import { zNearestExcept } from './z-nearest.ts';
import { Z } from './zombies.ts';

// scratch for the filter below: one module-level function instead of a closure per scan (hot path)
let ox = 0;
let oz = 0;
let oOwn = -2;
const clearTo = (i: number): boolean => clearLine(ox, oz, Z.x[i], Z.z[i], oOwn);

/** zNearestExcept among the zombies a shooter at (x, z) can hit; `own`: id of the shooter's building (-2: none). */
export function zNearestClear(x: number, z: number, range: number, skip: number, own = -2): number {
  ox = x;
  oz = z;
  oOwn = own;
  return zNearestExcept(x, z, range, skip, clearTo);
}

/** A shooter at (x, z) has a clear line to zombie row i. */
export function zShotClear(x: number, z: number, i: number, own = -2): boolean {
  return clearLine(x, z, Z.x[i], Z.z[i], own);
}
