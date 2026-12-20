// Sample all water and relief combinations across the two largest custom grids.
import { expect, test } from 'vitest';
import { SIZES_BY_FILE, spawnRoutes, specsOf } from './spawn-paths-check.ts';

test.each(specsOf(SIZES_BY_FILE['spawn-paths-extra']).filter((spec) => spec.seed === 1))(
  '$size $water $relief seed $seed: every side spawns on a wide route to the camp',
  (spec) => expect(spawnRoutes(spec)).toEqual({ sides: 4, empty: 0, narrow: [] }),
  30000,
);
