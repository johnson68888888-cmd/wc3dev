// Choose a connected patch near the player's base before camps, wildlife and waves are placed.

import { footprint, placeBuilding } from '../buildings/buildings.ts';
import { buildCheck } from '../buildings/tech.ts';
import { ALLY_PLAN as P } from '../data/ally.ts';
import { BDEF } from '../data/buildings.ts';
import { DOMAIN_GAP } from '../data/domains.ts';
import { battleFront, frontAlly } from '../data/fronts.ts';
import { SUPPORT_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { nearDomain } from './domain-ground.ts';
import { fDist } from './flow.ts';
import { CAMP, cellIdx, MAP } from './grid.ts';

function allyGround(x: number, z: number): boolean {
  const c = cellIdx(x, z);
  return c >= 0 && Number.isFinite(fDist[c]) && !nearDomain(x, z, DOMAIN_GAP.found);
}
function tryRing(radius: number): boolean {
  const f = SUPPORT_F;
  const fp = footprint(BDEF.cc, 0, 0);

  for (let t = -radius; t < radius; t += P.stride)
    for (let side = 0; side < 4; side++) {
      const dx = side % 2 ? t : radius;
      const dz = side % 2 ? radius : -t;
      const sign = 1 - 2 * (side >> 1);
      footprint(BDEF.cc, CAMP.x + dx * sign, CAMP.z + dz * sign, fp);
      if (!allyGround(fp.cx, fp.cz) || buildCheck(f, BDEF.cc, fp)) continue;
      placeBuilding('cc', fp.cx, fp.cz, true, f);
      return true;
    }
  return false;
}
export function foundAlly(): boolean {
  const f = SUPPORT_F;
  const front = battleFront(MAP);
  if (front) {
    const [x, z] = frontAlly(MAP, front);
    const fp = footprint(BDEF.cc, x, z);
    if (!buildCheck(f, BDEF.cc, fp)) {
      placeBuilding('cc', fp.cx, fp.cz, true, f);
      return true;
    }
  }
  for (let r = P.first; r <= P.last; r += P.stride) if (tryRing(r)) return true;
  // A hand-authored map may have no connected clear patch. Never keep a phantom ally alive.
  G.out[f] = true;
  return false;
}
