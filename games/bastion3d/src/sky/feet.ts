// How a fighter with a body in the match moves by its own power: along walls and trees, never into them.
import { nearestFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, SLIDE, slideBody } from '../world/grid.ts';

/** Radius of the ground a running fighter needs free (m), whatever its body. */
const FEET = 0.4;

/** Moves `o` by (dx, dz) on its own feet. */
export function stride(o: { x: number; z: number }, dx: number, dz: number): void {
  [SLIDE[0], SLIDE[1], SLIDE[2], SLIDE[3], SLIDE[4]] = [o.x, o.z, dx, dz, FEET];
  slideBody();
  [o.x, o.z] = SLIDE;
}
/** (x, z), or the nearest ground to it where one can stand. */
export function firmGround(x: number, z: number): [number, number] {
  const c = cellIdx(x, z);
  const free = c >= 0 && gBlock[c] !== CELL.free ? nearestFree(c) : -1;
  return free < 0 ? [x, z] : [cellX(free), cellZ(free)];
}
