// Rams: a ram's blow on a wooden building deals RAM.woodMul × a plain walker's, on stone the same; the spawn roll is a
// pure function of type, wave and id.
import { expect, test } from 'vitest';
import { placeBuilding } from './buildings.ts';
import type { BuildingKey } from './data/buildings.ts';
import { BLD_MATERIAL } from './data/material.ts';
import { RAM } from './data/ram.ts';
import { ZRANK, ZTYPE } from './data/zombies.ts';
import { dummy, findSpot, freshGame, runSim } from './test-fixtures.ts';
import { bloatRoll, ramRoll, shadeRoll } from './waves.ts';
import { Z } from './zombies.ts';

/** Hp a fresh `key` building loses to the first blow of a walker of `rank` standing on it. */
function firstBlow(key: BuildingKey, rank: number): number {
  freshGame(true);
  const b = placeBuilding(key, ...findSpot(key), true);
  const i = dummy(b.x, b.z, ZTYPE.walker);
  Z.rank[i] = rank;
  expect(runSim(10, () => b.hp < b.mhp)).toBe(true);
  return b.mhp - b.hp;
}

test('a ram hits a wooden wall RAM.woodMul times as hard as a walker', () => {
  expect(BLD_MATERIAL.wall).toBe('wood');
  expect(firstBlow('wall', ZRANK.ram)).toBeCloseTo(firstBlow('wall', ZRANK.none) * RAM.woodMul);
});

test('a ram hits a stone tower like a walker', () => {
  expect(BLD_MATERIAL.tower).toBe('stone');
  expect(firstBlow('tower', ZRANK.ram)).toBeCloseTo(firstBlow('tower', ZRANK.none));
});

test('the ram roll is a pure function of type, wave and id, at the data share, walkers from RAM.from', () => {
  let n = 0;
  let other = 0;
  const total = 20000;
  for (let id = 1; id <= total; id++) {
    const r = ramRoll(ZTYPE.walker, RAM.from, id);
    expect(ramRoll(ZTYPE.walker, RAM.from, id)).toBe(r);
    expect(ramRoll(ZTYPE.walker, RAM.from - 1, id)).toBe(false);
    expect(ramRoll(ZTYPE.runner, RAM.from, id)).toBe(false);
    n += +r;
    other += +(r && (shadeRoll(ZTYPE.walker, RAM.from, id) || bloatRoll(ZTYPE.walker, RAM.from, id)));
  }
  expect(Math.abs(n / total - RAM.share)).toBeLessThan(0.02);
  // its own hash: rams are not a slice of the shades or bloaters
  expect(other / n).toBeLessThan(0.5);
});
