// The open ground of the lab page 苍穹机械神庭: a level plain cleared of trees, camps and buildings.
import { BLD, bDestroy } from '../../buildings/buildings.ts';
import { DEFAULT_MAP, type MapSpec } from '../../data/map.ts';
import { LAYER } from '../../scenario/layer-gen.ts';
import { mapReset } from '../../scenario/triggers.ts';
import { computeFlow } from '../../world/flow.ts';
import { CELL, gBlock, HALF, N } from '../../world/grid.ts';
import { emptyField } from '../drill-fixture.ts';

export const FIELD_MAP: MapSpec = {
  ...DEFAULT_MAP,
  seed: 3,
  size: 'medium',
  water: 'none',
  relief: 'flat',
  trees: 'sparse',
  fog: 'off',
};
/** Where one machine is shown and tried by itself, facing +x; its targets stand to the east. */
export const PLINTH = { x: -14, z: 34 };
const PLAIN = { x0: -80, x1: 80, z0: -86, z1: 72 };
export const onPlain = (x: number, z: number): boolean => x > PLAIN.x0 && x < PLAIN.x1 && z > PLAIN.z0 && z < PLAIN.z1;

/** Nobody on the field and nothing in the way. */
export function emptyPlain(): void {
  emptyField();
  LAYER.sites = [];
  LAYER.fixed = 0;
  LAYER.doc = { sites: [], camps: [], zones: [], triggers: [], features: [] };
  mapReset();
  for (const b of BLD) if (b?.alive && onPlain(b.x, b.z)) bDestroy(b, true);
  for (let z = PLAIN.z0; z < PLAIN.z1; z++)
    for (let x = PLAIN.x0; x < PLAIN.x1; x++) {
      const c = Math.floor(z + HALF) * N + Math.floor(x + HALF);
      if (gBlock[c] === CELL.tree || gBlock[c] === CELL.cliff) gBlock[c] = CELL.free;
    }
  computeFlow();
}
