// Nearest-zombie search for shooters and units (optional per-candidate filter). No three / DOM.

import { ZOMBIE, ZT } from './data/zombies.ts';
import { cloakHides } from './detect-state.ts';
import { MAX_RAD, Z, ZSTATE, zGather, zHitD2, zHits } from './zombies.ts';

/** Query point and range for zNearestScan, written by hot callers (a double passed to a call is a heap number). */
export const NQ = new Float64Array(3);
export const NQ_X = 0;
export const NQ_Z = 1;
export const NQ_RANGE = 2;
/** Nearest targetable zombie (no undetected shade) in range of its body, dormant ones ranked farther; -1 if none. */
export const zNearest = (x: number, z: number, range: number): number => zNearestExcept(x, z, range, -1);
/**
 * Nearest zombie as zNearest, skipping `skip` and any `ok` rejects (null: all); `ok` must not search zombies itself.
 */
export function zNearestExcept(
  x: number,
  z: number,
  range: number,
  skip: number,
  ok: ((i: number) => boolean) | null = null,
): number {
  NQ[NQ_X] = x;
  NQ[NQ_Z] = z;
  NQ[NQ_RANGE] = range;
  return zNearestScan(skip, ok);
}
/**
 * zNearestExcept for the point and range in NQ. `reach` runs for every candidate in range (keep it cheap); `ok` only
 * for one that beats the best so far (rays). Neither may gather or search zombies. The hits come from zGather and the
 * loop is inline: a visitor callback gets its squared distance as a boxed double on every call.
 */
export function zNearestScan(
  skip: number,
  ok: ((i: number) => boolean) | null,
  reach: ((i: number) => boolean) | null = null,
): number {
  const range = NQ[NQ_RANGE];
  const n = zGather(NQ[NQ_X], NQ[NQ_Z], range + MAX_RAD);
  const hits = zHits();
  const hd2 = zHitD2();
  let best = -1;
  let bd = Number.POSITIVE_INFINITY;
  for (let k = 0; k < n; k++) {
    const i = hits[k] as number;
    if (Z.state[i] === ZSTATE.dying || i === skip || cloakHides(Z.rank, Z.x, Z.z, i)) continue;
    const d = Math.sqrt(hd2[k] as number) - ZT[Z.type[i]].rad;
    if (d > range || (reach !== null && !reach(i))) continue;
    const s = Z.state[i] === ZSTATE.dormant ? d * ZOMBIE.dormantFar + ZOMBIE.dormantAdd : d;
    // the filter runs only for a candidate that beats the best so far: at most one ray per zombie per scan
    if (s < bd && (ok === null || ok(i))) {
      bd = s;
      best = i;
    }
  }
  return best;
}
