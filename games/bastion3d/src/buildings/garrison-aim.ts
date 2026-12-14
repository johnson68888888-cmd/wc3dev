// Garrisoned soldiers' aim (garrison-view.ts): the zombie a soldier on the battlements tracks, from the spatial hash's
// candidates instead of every zombie. View logic without three, so it is testable in Node.
import { GARRISON_VIEW } from '../data/view-units.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';

/** Row of the living zombie to aim at within `range` m of (x, z), or -1. Row `keep` (-1: none) stays the target while
 *  it lives in range; another zombie takes over only within `switchD2` × its squared distance. */
export function garrisonAim(x: number, z: number, range: number, keep: number): number {
  const r2 = range * range;
  let best = -1;
  let bestD2 = r2;
  if (keep >= 0 && keep < Z.n && Z.state[keep] !== ZSTATE.dying) {
    const dx = Z.x[keep] - x;
    const dz = Z.z[keep] - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < r2) {
      best = keep;
      bestD2 = d2 * GARRISON_VIEW.switchD2;
    }
  }
  const n = zGather(x, z, range);
  const hits = zHits();
  for (let q = 0; q < n; q++) {
    const i = hits[q];
    if (Z.state[i] === ZSTATE.dying) continue;
    const dx = Z.x[i] - x;
    const dz = Z.z[i] - z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = i;
    }
  }
  return best;
}
