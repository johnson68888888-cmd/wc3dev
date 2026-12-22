// The same check is used by the planner and by the independent campaign observer.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { CITY } from '../data/ai.ts';
import { openGround } from '../dev/test-fixtures.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { crossing } from './curtain.ts';
import { HORDE_F } from './horde-state.ts';

test.each([HUMAN, HORDE_F])('terrain can anchor a gate, and a cut tree opens a breach for faction %i', (f) => {
  newGame(1, 4);
  const x = 40.5;
  const z = 40.5;
  const r = CITY.front;
  openGround(x, z, r + 3);
  for (let j = -r; j <= r; j++) {
    gBlock[cellIdx(x - r, z + j)] = CELL.water;
    gBlock[cellIdx(x + r, z + j)] = CELL.cliff;
    gBlock[cellIdx(x + j, z - r)] = CELL.tree;
    if (Math.abs(j) > 1) gBlock[cellIdx(x + j, z + r)] = CELL.tree;
  }
  const path: number[] = [];
  expect(crossing(x, z, r, f, path)).toBe(true);
  placeBuilding(f === HUMAN ? 'gate' : 'D02', x, z + r, true, f);
  expect(crossing(x, z, r, f, path)).toBe(false);
  expect(crossing(x, z, r, f, path, true)).toBe(true);
  const hole = cellIdx(x + 3, z - r);
  gBlock[hole] = CELL.free;
  expect(crossing(x, z, r, f, path)).toBe(true);
  expect(path).toContain(hole);
});
