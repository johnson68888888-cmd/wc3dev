// Cold nights: on snow ground (biome or weather) unburnt zombies walk COLD.zSpd × at night while soldiers move freely.
import { beforeEach, expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { COLD } from '../data/weather-sim.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { cellIdx, gFire } from '../world/grid.ts';
import { soldierSpeed } from '../world/slope-speed.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { isCold, zColdSpeed } from './warmth.ts';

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
