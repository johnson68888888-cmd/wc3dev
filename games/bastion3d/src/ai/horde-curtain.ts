// A colony may close a flank against the shore, the tree line or a cliff. Keep both mouths flat and wide.
import { BLD, footprint } from '../buildings/buildings.ts';
import { placeCheck } from '../buildings/tech.ts';
import { BDEF } from '../data/buildings.ts';
import { oriented } from '../data/footprint.ts';
import { fDist } from '../world/flow.ts';
import { frontReserved } from '../world/front-grid.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { natural } from './curtain.ts';
import type { Rampart } from './horde-industry-state.ts';
import { HORDE_F as H } from './horde-state.ts';

function mouth(x: number, z: number, v: boolean) {
  const d = oriented('D02', v);
  const fp = footprint(d, x, z);
  if (placeCheck(H, d, fp, true, true)) return false;
  for (const s of [-1, 1])
    for (let k = -1; k <= 1; k++) {
      const c = cellIdx(x + (v ? s : k), z + (v ? k : s));
      if (c < 0 || gBlock[c] !== CELL.free || frontReserved(c) || !Number.isFinite(fDist[c])) return false;
    }
  return true;
}
function bank(x: number, z: number) {
  const c = cellIdx(x, z);
  if (c < 0 || frontReserved(c)) return false;
  if (natural(gBlock[c])) return true;
  return !placeCheck(H, BDEF.D01, footprint(BDEF.D01, x, z), true, true);
}
export function bankCourt(line: Rampart): boolean {
  const a = line.court;
  if (!a || !mouth(line.x, line.z, line.vertical) || !mouth(2 * a.x - line.x, 2 * a.z - line.z, line.vertical))
    return false;
  const r = line.wing + 1;
  // Do not cut across an existing hatchery door or capture a second nest.
  if (
    BLD.some(
      (b) =>
        b.alive &&
        b.f === H &&
        b.id !== a.id &&
        Math.max(Math.abs(b.x - a.x), Math.abs(b.z - a.z)) < r + b.def.w / 2 + 2,
    )
  )
    return false;
  for (let j = -r; j <= r; j++) {
    for (const side of [-r, r]) {
      if (!bank(a.x + j, a.z + side) || !bank(a.x + side, a.z + j)) return false;
    }
  }
  return true;
}
