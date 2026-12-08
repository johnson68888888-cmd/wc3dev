// Projectile rules: an arrow follows its target when the target's row moves, and never hits whoever takes the row.

import { expect, test } from 'vitest';
import { SOLDIER } from './data/units.ts';
import { ZTYPE } from './data/zombies.ts';
import { fireProj, P, stepProjs } from './projectiles.ts';
import { freshGame } from './test-fixtures.ts';
import { Z, zKill, zRemove, zSpawn } from './zombies.ts';

/** Steps projectiles until none is left in flight. */
function land(): void {
  for (let k = 0; k < 100 && P.n > 0; k++) stepProjs(0.05);
}

test('an arrow hits its target after swap-removal moved the target to another row', () => {
  freshGame();
  zSpawn(ZTYPE.walker, 20, 20, false);
  const b = zSpawn(ZTYPE.walker, 30, 20, false);
  const id = Z.id[b];
  fireProj(30, 3, 10, b, 1, 'chaos', SOLDIER.arrow);
  zRemove(0); // the last row (the target) moves to row 0
  land();
  expect(Z.id[0]).toBe(id);
  expect(Z.hp[0]).toBe(Z.mhp[0] - 1);
});

test('an arrow whose target died does not hit the zombie that takes its row', () => {
  freshGame();
  const a = zSpawn(ZTYPE.walker, 30, 20, false);
  fireProj(30, 3, 10, a, 1, 'chaos', SOLDIER.arrow);
  zKill(a);
  zRemove(a);
  zSpawn(ZTYPE.walker, 30, 20, false); // reuses row a, at the arrow's landing spot
  land();
  expect(Z.hp[a]).toBe(Z.mhp[a]);
});
