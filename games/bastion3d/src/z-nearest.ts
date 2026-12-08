// Nearest-zombie search for shooters and units (optional per-candidate filter). No three / DOM.

import { ZOMBIE, ZT } from './data/zombies.ts';
import { cloakHides } from './detect-state.ts';
import { MAX_RAD, Z, ZSTATE, zEach } from './zombies.ts';

// zNearestExcept scratch: one module-level visitor instead of a closure per query (hot path)
const near = { range: 0, skip: -1, best: -1, bd: 0, ok: null as ((i: number) => boolean) | null };
function nearVisit(i: number, d2: number): void {
  if (Z.state[i] === ZSTATE.dying || i === near.skip || cloakHides(Z.rank, Z.x, Z.z, i)) return;
  const d = Math.sqrt(d2) - ZT[Z.type[i]].rad;
  if (d > near.range) return;
  const s = Z.state[i] === ZSTATE.dormant ? d * ZOMBIE.dormantFar + ZOMBIE.dormantAdd : d;
  // the filter runs only for a candidate that beats the best so far: at most one ray per zombie per scan
  if (s < near.bd && (near.ok === null || near.ok(i))) {
    near.bd = s;
    near.best = i;
  }
}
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
  near.range = range;
  near.skip = skip;
  near.ok = ok;
  near.best = -1;
  near.bd = Number.POSITIVE_INFINITY;
  zEach(x, z, range + MAX_RAD, nearVisit);
  return near.best;
}
