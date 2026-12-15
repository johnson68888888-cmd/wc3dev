// Pending edits must never take effect earlier just because a snapshot was loaded.
import { expect, test } from 'vitest';
import { bDamage, placeBuilding } from '../buildings/buildings.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { computeFlow, fDist, fNext } from '../world/flow.ts';
import { fellTree, gBld, gClaim, trees } from '../world/grid.ts';
import { loadGame, saveGame } from './save.ts';

test('derived grids round-trip before and after the next scheduled flow update', () => {
  freshGame();
  const wall = placeBuilding('wall', 8, 6, true);
  placeBuilding('saw', ...freeNearFp('saw', 14, 10), true);
  computeFlow();
  const dist = fDist.slice();
  const next = fNext.slice();
  bDamage(wall, 20, 'siege');
  placeBuilding('house', -9, -8, true);
  fellTree(trees[0].c);
  const save = saveGame();
  const bld = gBld.slice();
  const claim = gClaim.slice();
  expect(claim.some((c) => c >= 0)).toBe(true);
  computeFlow();
  const after = fDist.slice();
  expect(after).not.toEqual(dist);
  freshGame();
  loadGame(save);
  expect(fDist).toEqual(dist);
  expect(fNext).toEqual(next);
  expect(gBld).toEqual(bld);
  expect(gClaim).toEqual(claim);
  expect(saveGame().flow).toEqual(save.flow);
  computeFlow();
  expect(fDist).toEqual(after);
});
