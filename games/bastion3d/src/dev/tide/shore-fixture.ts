// The lab's stretch of coast: open sand with the sea behind it, cleared of trees and camps.
import { BLD, bDestroy } from '../../buildings/buildings.ts';
import { DEFAULT_MAP, type MapSpec } from '../../data/map.ts';
import { HALLS } from '../../data/tide-lab.ts';
import { clearTides } from '../../tide/court.ts';
import { computeFlow } from '../../world/flow.ts';
import { CELL, gBlock, HALF, N } from '../../world/grid.ts';
import { emptyField } from '../drill-fixture.ts';

export const SHORE_MAP: MapSpec = {
  ...DEFAULT_MAP,
  seed: 3,
  size: 'small',
  water: 'sea',
  relief: 'flat',
  trees: 'sparse',
  fog: 'off',
};
/** Where the actor under test stands; it faces +x, along the beach. */
export const SHORE = { x: -11, z: -33 };
/** The cleared ground. */
const SAND = { x0: -34, x1: 38, z0: -60, z1: -12 };
export const onSand = (x: number, z: number): boolean => x > SAND.x0 && x < SAND.x1 && z > SAND.z0 && z < SAND.z1;

/** Nobody on the field, no trees in the way, the landmarks solid. */
export function emptyShore(): void {
  emptyField();
  clearTides();
  for (const b of BLD) if (b?.alive && onSand(b.x, b.z)) bDestroy(b, true);
  openSand();
  computeFlow();
}
const cell = (v: number) => Math.floor(v + HALF);
function openSand(): void {
  for (let z = SAND.z0; z < SAND.z1; z++)
    for (let x = SAND.x0; x < SAND.x1; x++) {
      const c = cell(z) * N + cell(x);
      if (gBlock[c] === CELL.tree || gBlock[c] === CELL.cliff) gBlock[c] = CELL.free;
    }
  for (const h of HALLS)
    for (let z = h.z - h.d / 2; z < h.z + h.d / 2; z++)
      for (let x = h.x - h.w / 2; x < h.x + h.w / 2; x++) gBlock[cell(z) * N + cell(x)] = CELL.cliff;
}
