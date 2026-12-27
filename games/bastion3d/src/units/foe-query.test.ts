// Tower aim uses centre distance. Area skills and equal centres use the edge, then signed key.
import { expect, test } from 'vitest';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { FLOW_F, HUMAN } from '../sim/faction.ts';
import { Z, ZSTATE, zIndex, zSpawn } from '../zombies/zombies.ts';
import { countFoes, firstFoe, nearestAim } from './foe-query.ts';
import { foesNear, nearestBody } from './foes.ts';
import { uSpawn } from './units.ts';

test('guns prefer centres and area attacks prefer edges, respecting exclusions and exact boundaries', () => {
  freshGame(true);
  const near = Z.id[zSpawn(ZTYPE.walker, 4, 0)];
  const a = Z.id[zSpawn(ZTYPE.fat, 4.25, 0)];
  const b = Z.id[zSpawn(ZTYPE.fat, -4.25, 0)];
  zSpawn(ZTYPE.walker, 0.5, 0, false);
  Z.state[zSpawn(ZTYPE.walker, 2, 0)] = ZSTATE.dying;
  zIndex();
  expect(countFoes(HUMAN, 0, 0, 5)).toBe(3);
  expect(foesNear(HUMAN, 0, 0, 5).map((q) => q.key)).toEqual([a, b, near]);
  expect(firstFoe(HUMAN, 0, 0, 5)).toBe(a);
  expect(nearestBody(HUMAN, 0, 0, 5, new Set([a]))?.key).toBe(b);
  expect(nearestAim(HUMAN, 0, 0, 5, 4)).toBe(near);
  expect(nearestAim(HUMAN, 0, 0, 4, 0)).toBe(0);
  expect(nearestAim(HUMAN, 0, 0, 5, 4.25)).toBe(a);
  expect(nearestAim(HUMAN, 0, 0, 5, 4, new Set([near, a]))).toBe(b);
  expect(nearestAim(HUMAN, 0, 0, 5, 0, undefined, { open: (x) => x < 0 })).toBe(b);
});

test('the opposing side targets soldiers, and a nested strike cannot change the first strike snapshot', () => {
  freshGame(true);
  const one = uSpawn('guardsman', -6, 0, HUMAN);
  const two = uSpawn('guardsman', 6, 0, HUMAN);
  const enemy = Z.id[zSpawn(ZTYPE.walker, 0, 0)];
  zIndex();
  const area = foesNear(FLOW_F, 0, 0, 8);
  expect(nearestAim(FLOW_F, 0, 0, 8, 1)).toBe(-two.id);
  expect(nearestBody(FLOW_F, 0, 0, 8, new Set([-two.id]))?.key).toBe(-one.id);
  expect(nearestAim(HUMAN, 0, 0, 1, 0)).toBe(enemy);
  one.x = 12;
  expect(countFoes(FLOW_F, 0, 0, 8)).toBe(1);
  expect(area.map((q) => [q.key, q.x])).toEqual([
    [-two.id, 6],
    [-one.id, -6],
  ]);
});
