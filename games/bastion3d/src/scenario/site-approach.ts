// Land an order inside a landmark on the closest reachable side of its solid footprint.
import { SITE_BODY } from '../data/map-layer.ts';
import { groundRegion } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock } from '../world/grid.ts';
import { gSite, LAYER, siteReach } from './layer-gen.ts';

export function siteApproach(c: number, x: number, z: number, faction: number): number {
  const k = gSite[c] - 1;
  const d = LAYER.doc?.sites[k];
  if (!d) return -1;
  const size = SITE_BODY[d.appearance ?? d.kind];
  const from = cellIdx(x, z);
  if (!size || from < 0) return -1;
  const p = LAYER.sites[k];
  const region = groundRegion(from, faction);
  const reach = d.kind === 'seat' ? Math.max(...size) + 4 : siteReach(d);
  const reachable = (j: number) => gBlock[j] === CELL.free && groundRegion(j, faction) === region;
  let best = -1;
  let distance = Number.POSITIVE_INFINITY;
  for (let dz = -size[1] - 1; dz <= size[1] + 1; dz++) {
    for (let dx = -size[0] - 1; dx <= size[0] + 1; dx++) {
      const j = cellIdx(p.x + dx, p.z + dz);
      if (!reachable(j)) continue;
      const cost = (cellX(j) - x) ** 2 + (cellZ(j) - z) ** 2;
      if (cost < distance && dx * dx + dz * dz <= reach * reach) {
        distance = cost;
        best = j;
      }
    }
  }
  return best;
}
