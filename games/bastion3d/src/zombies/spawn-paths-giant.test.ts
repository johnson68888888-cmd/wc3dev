// Spawn paths on giant maps (spawn-paths.test.ts covers the smaller sizes): every side of the first wave spawns on
// cells whose flow route to the camp keeps to the wide passages, on every water, relief and seed.
import { expect, test } from 'vitest';
import { SIZES_BY_FILE, spawnRoutes, specsOf } from './spawn-paths-check.ts';

test.each(specsOf(SIZES_BY_FILE['spawn-paths-giant']))(
  '$size $water $relief seed $seed: every side spawns on a wide route to the camp',
  (spec) => expect(spawnRoutes(spec)).toEqual({ sides: 4, empty: 0, narrow: [] }),
);
