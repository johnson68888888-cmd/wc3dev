// Shot line of sight: towers, ballistas, catapults, garrisons and soldiers only pick targets they have a clear line to
// (vision.ts clearLine), so a zombie behind cliffs, trees or a foreign building is skipped for the next candidate.
// Reach grows from high ground (high-range.ts).
import { hypot } from '@wc3dev/core';
import { HIGH_GROUND } from '../data/damage.ts';
import { HIGH_RANGE } from '../data/high-range.ts';
import { ZT } from '../data/zombies.ts';
import { HUMAN } from '../sim/faction.ts';
import { GY, groundY, groundYIdx, RELIEF_SPAN } from '../world/heights.ts';
import { blockedRays, inShadow } from '../world/ray-cover.ts';
import { clearLine, clearShotAt, startRays } from '../world/vision.ts';
import { volleyCost, volleyMargin } from '../zombies/volley.ts';
import { crowd, Z } from '../zombies/zombies.ts';
import { MAX_RANGE_MUL, rangeMul } from './high-range.ts';
import { firstVisible, visibleGather } from './shot-mask.ts';
import {
  distanceOnly,
  NQ,
  NQ_RANGE,
  NQ_X,
  NQ_Z,
  ordinaryTarget,
  rankCandidates,
  zAskFor,
  zNearestScan,
} from './z-nearest.ts';

// scratch for the filter below: one module-level function instead of a closure per scan (hot path)
// (doubles in a typed array: a module-level double written per call is a heap number each time)
/** The shooter for zNearestClear, written by the caller: position, range before height, nearest allowed distance. */
export const SHOT = new Float64Array(8);
export const SHOT_X = 0;
export const SHOT_Z = 1;
export const SHOT_RANGE = 2;
export const SHOT_MIN = 3;
const SHOT_Y = 4;
const SHOT_D = 5;
const SHOT_FAR = 6;
const SHIFT = 7;
const inReach = (i: number): boolean => {
  const dx = Z.x[i] - SHOT[SHOT_X];
  const dz = Z.z[i] - SHOT[SHOT_Z];
  const length = Math.sqrt(dx * dx + dz * dz);
  if (inShadow(dx, dz, length)) return false;
  const d = length - ZT[Z.type[i]].rad;
  if (d < SHOT[SHOT_MIN] || d > SHOT[SHOT_FAR]) return false;
  if (RELIEF_SPAN.lo === RELIEF_SPAN.hi) return d <= SHOT[SHOT_RANGE];
  SHOT[SHOT_D] = d; // a double live across a call is boxed in Maglev
  groundYIdx(Z.x, i, Z.z, i);
  const t = Math.max(-1, Math.min(1, (SHOT[SHOT_Y] - GY[0]) / HIGH_GROUND.diff));
  const mul = 1 + (t > 0 ? t * HIGH_RANGE.bonus : t * HIGH_RANGE.penalty);
  return SHOT[SHOT_D] <= SHOT[SHOT_RANGE] * mul;
};

/** Zombie row i is within `range` (before height) of a shooter at (x, z), measured to its body. */
export const zInReach = (x: number, z: number, range: number, i: number): boolean =>
  hypot(Z.x[i] - x, Z.z[i] - z) - ZT[Z.type[i]].rad <= range * rangeMul(groundY(x, z) - groundY(Z.x[i], Z.z[i]));

/**
 * The nearest zombie (zNearestExcept) the shooter in SHOT can hit within its range (scaled by height) and not nearer
 * than its min (catapult); `own`: id of the shooter's building (-2: none); `f`: the shooter's faction. Sets and reads
 * SHOT only: no double crosses the call.
 */
export function zNearestClear(skip: number, own = -2, f: number = HUMAN, slot = -1): number {
  zAskFor(f);
  SHOT[SHOT_Y] = groundY(SHOT[SHOT_X], SHOT[SHOT_Z]);
  // A bilinear sample never goes below the lowest corner. Keep slack for floating point roundoff.
  SHOT[SHOT_FAR] = SHOT[SHOT_RANGE] * rangeMul(SHOT[SHOT_Y] - RELIEF_SPAN.lo) + 1e-8;
  NQ[NQ_X] = SHOT[SHOT_X];
  NQ[NQ_Z] = SHOT[SHOT_Z];
  startRays(SHOT[SHOT_X], SHOT[SHOT_Z], own, SHOT[SHOT_Y] - RELIEF_SPAN.lo + 1e-8 < HIGH_GROUND.diff);
  SHOT[SHIFT] = volleyMargin(crowd, Z);
  NQ[NQ_RANGE] = Math.min(SHOT[SHOT_RANGE] * MAX_RANGE_MUL, SHOT[SHOT_FAR] + SHOT[SHIFT]);
  if (own === -2 && Number.isFinite(SHOT[SHIFT])) {
    if (distanceOnly()) {
      const target = firstVisible(SHOT[SHOT_X], SHOT[SHOT_Z], NQ[NQ_RANGE], SHOT[SHOT_FAR], SHOT[SHIFT], slot);
      if (target === -1 || (target >= 0 && ordinaryTarget(target, skip) && inReach(target) && clearShotAt(target)))
        return target;
    } else {
      const n = visibleGather(SHOT[SHOT_X], SHOT[SHOT_Z], NQ[NQ_RANGE], SHOT[SHIFT], slot);
      if (n >= 0) return rankCandidates(n, skip, clearShotAt, inReach);
    }
  }
  const i = zNearestScan(skip, clearShotAt, inReach);
  volleyCost(blockedRays);
  return i;
}

/** A shooter at (x, z) has a clear line to zombie row i. */
export function zShotClear(x: number, z: number, i: number, own = -2): boolean {
  return clearLine(x, z, Z.x[i], Z.z[i], own);
}
