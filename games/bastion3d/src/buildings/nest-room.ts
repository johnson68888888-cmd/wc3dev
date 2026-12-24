// Whether a hive at a spot could wall itself in: the same ground its rampart (ai/horde-rampart.ts) asks for, with the
// trees that founding fells taken as open.
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { gSite } from '../scenario/layer-gen.ts';
import { gDomain } from '../world/domain-ground.ts';
import { frontReserved } from '../world/front-grid.ts';
import { CAMP, CELL, cellIdx, gBlock } from '../world/grid.ts';
import { flatCells } from '../world/heights.ts';

const good = (c: number): boolean =>
  c >= 0 && (gBlock[c] === CELL.free || gBlock[c] === CELL.tree) && !gSite[c] && !gDomain[c] && !frontReserved(c);
function ringOpen(x: number, z: number, r: number): boolean {
  const cells: number[] = [];
  for (let a = -r - 1; a <= r + 1; a++)
    for (let d = -r - 1; d <= r + 1; d++) {
      const reach = Math.max(Math.abs(a), Math.abs(d));
      if (reach < r - 1) continue;
      const c = cellIdx(x + a, z + d);
      if (!good(c)) return false;
      if (reach === r) cells.push(c);
    }
  return flatCells(cells);
}
function gateOpen(x: number, z: number, r: number): boolean {
  const [dx, dz] = [CAMP.x - x, CAMP.z - z];
  const wide = Math.abs(dx) > Math.abs(dz);
  const cells: number[] = [];
  for (let d = r + 1; d <= r + I.apron + 1; d++)
    for (let k = -I.bastion - 1; k <= I.bastion + 1; k++) {
      const c = wide ? cellIdx(x + d * Math.sign(dx), z + k) : cellIdx(x + k, z + d * Math.sign(dz));
      if (!good(c)) return false;
      cells.push(c);
    }
  return flatCells(cells);
}
/** 0: no wall fits, 1: a walled court, 2: also an outer gate towards the city. */
export function courtRoom(x: number, z: number): 0 | 1 | 2 {
  const r = I.courtRadius.find((n) => ringOpen(x + 0.5, z + 0.5, n));
  if (r === undefined) return 0;
  return gateOpen(x + 0.5, z + 0.5, r) ? 2 : 1;
}
