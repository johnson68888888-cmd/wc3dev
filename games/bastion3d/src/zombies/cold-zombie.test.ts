// Cold nights slow zombies by COLD.zSpd (night on a snow biome or in snow weather); day, clear temperate maps and
// burning zombies keep full speed.
import { beforeEach, expect, test } from 'vitest';
import { COLD } from '../data/weather-sim.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { zColdSpeed } from '../weather/warmth.ts';
import { CELL, gBlock, gHeight, NN } from '../world/grid.ts';
import { cornerHeights } from '../world/heights.ts';
import { zombieSlope } from '../world/slope-speed.ts';
import { Z, zSpawn } from './zombies.ts';

const u = new Float64Array(3);
const speed = (i: number): number => {
  u[0] = 1;
  u[1] = 0;
  zombieSlope(i, u);
  return u[2];
};

let z = 0;
beforeEach(() => {
  freshGame(true);
  for (let c = 0; c < NN; c++) {
    gBlock[c] = CELL.free;
    gHeight[c] = 0;
  }
  cornerHeights();
  G.wet = 0;
  G.night = true;
  G.map = { ...G.map, biome: 'snow', weather: 'clear' };
  z = zSpawn(ZTYPE.walker, 0, 0);
});

test('night on the snow biome or in snow weather slows a zombie by COLD.zSpd', () => {
  expect(zColdSpeed(z)).toBe(COLD.zSpd);
  expect(speed(z)).toBeCloseTo(COLD.zSpd, 10);
  G.map = { ...G.map, biome: 'temperate', weather: 'snow' };
  expect(speed(z)).toBeCloseTo(COLD.zSpd, 10);
});

test('no slow by day, or at night on a clear temperate map', () => {
  G.night = false;
  expect(zColdSpeed(z)).toBe(1);
  expect(speed(z)).toBe(1);
  G.night = true;
  G.map = { ...G.map, biome: 'temperate', weather: 'clear' };
  expect(zColdSpeed(z)).toBe(1);
  expect(speed(z)).toBe(1);
});

test('a burning zombie is exempt', () => {
  Z.burn[z] = 1;
  expect(zColdSpeed(z)).toBe(1);
  expect(speed(z)).toBe(1);
});
