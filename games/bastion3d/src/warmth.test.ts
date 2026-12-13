// Cold nights: on snow ground (biome or weather) unburnt zombies walk COLD.zSpd × at night while soldiers move freely.
import { beforeEach, expect, test } from 'vitest';
import { BLD } from './buildings.ts';
import { COLD } from './data/weather-sim.ts';
import { ZTYPE } from './data/zombies.ts';
import { G } from './game-state.ts';
import { cellIdx, gFire } from './grid.ts';
import { soldierSpeed } from './slope-speed.ts';
import { freshGame } from './test-fixtures.ts';
import { uSpawn } from './units.ts';
import { isCold, zColdSpeed } from './warmth.ts';
import { Z, zSpawn } from './zombies.ts';

const AT = 30;

beforeEach(() => {
  freshGame(true);
  for (const b of BLD) b.alive = false;
  gFire.fill(0);
  G.night = true;
  G.wet = 0;
  G.map = { ...G.map, biome: 'snow', weather: 'clear' };
});

test('night on snow slows unburnt zombies by COLD.zSpd and leaves burning zombies or daytime untouched', () => {
  const i = zSpawn(ZTYPE.walker, AT, AT, true);
  expect(isCold()).toBe(true);
  expect(zColdSpeed(i)).toBe(COLD.zSpd);
  Z.burn[i] = 2;
  expect(zColdSpeed(i)).toBe(1);
  Z.burn[i] = 0;
  G.night = false;
  expect(isCold()).toBe(false);
  expect(zColdSpeed(i)).toBe(1);
});

test('soldiers are never slowed by cold nights', () => {
  const s = uSpawn('ranger', AT, AT);
  const cold = soldierSpeed(s, 1, 0);
  gFire[cellIdx(AT, AT)] = 100;
  const warm = soldierSpeed(s, 1, 0);
  expect(cold).toBeCloseTo(warm, 6);
});
