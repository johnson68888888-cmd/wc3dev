// Resolve a soldier's final displacement and recover from newly blocked cells.
import { SOLDIER } from '../data/units.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { nearestFree } from '../world/flow.ts';
import { bodyBlocked, cellIdx, cellX, cellZ, SLIDE, slideBody } from '../world/grid.ts';
import type { Soldier } from './units.ts';
/** Moves by (mx, mz) with sliding collision; never ends inside a blocked cell. */
export function slide(s: Soldier): void {
  SLIDE[0] = s.x;
  SLIDE[1] = s.z;
  SLIDE[4] = SOLDIER.rad;
  const ally = isAlly(HUMAN, s.f);
  slideBody(ally);
  const nx = SLIDE[0];
  const nz = SLIDE[1];
  if (bodyBlocked(nx, nz, ally)) {
    const c = cellIdx(nx, nz);
    const f = c >= 0 ? nearestFree(c) : -1;
    if (f >= 0) {
      s.x = cellX(f);
      s.z = cellZ(f);
      return;
    }
  }
  s.x = nx;
  s.z = nz;
}
