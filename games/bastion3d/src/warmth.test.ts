// Cold nights: on snow ground (biome or weather) soldiers walk COLD.spd × at night unless a lit building or a burning
// cell is within COLD.warmR; day, temperate clear weather and zombies are untouched.
import { beforeEach, expect, test } from 'vitest';
import { BLD, placeBuilding } from './buildings.ts';
import { COLD } from './data/weather-sim.ts';
import { G } from './game-state.ts';
import { cellIdx, gFire } from './grid.ts';
import { soldierSpeed } from './slope-speed.ts';
import { freshGame } from './test-fixtures.ts';
import { uSpawn } from './units.ts';
import { coldSpeed, isCold, isWarm, soldierCold } from './warmth.ts';

const AT = 30;

beforeEach(() => {
  freshGame(true);
  for (const b of BLD) b.alive = false;
  gFire.fill(0);
  G.night = true;
  G.wet = 0;
  G.map = { ...G.map, biome: 'snow', weather: 'clear' };
});

test('night on the snow biome slows soldiers by COLD.spd; snow weather does the same', () => {
  expect(coldSpeed(AT, AT)).toBe(COLD.spd);
  G.map = { ...G.map, biome: 'temperate', weather: 'snow' };
  expect(coldSpeed(AT, AT)).toBe(COLD.spd);
});

test('no cold by day, on a temperate clear map, or off a cold map', () => {
  G.night = false;
  expect(coldSpeed(AT, AT)).toBe(1);
  G.night = true;
  G.map = { ...G.map, biome: 'temperate', weather: 'rain' };
  expect(coldSpeed(AT, AT)).toBe(1);
});

test('a lit brazier warms within warmR and not beyond', () => {
  placeBuilding('brazier', AT, AT, true);
  expect(isWarm(AT + COLD.warmR - 1, AT)).toBe(true);
  expect(coldSpeed(AT + COLD.warmR - 1, AT)).toBe(1);
  expect(isWarm(AT + COLD.warmR + 2, AT)).toBe(false);
  expect(coldSpeed(AT + COLD.warmR + 2, AT)).toBe(COLD.spd);
});

test('a building under construction does not warm; a finished command centre does', () => {
  const site = placeBuilding('cc', AT, AT);
  expect(isWarm(AT, AT)).toBe(false);
  site.done = true;
  site.hp = site.mhp;
  expect(isWarm(AT, AT)).toBe(true);
});

test('a burning cell warms within warmR', () => {
  gFire[cellIdx(AT, AT)] = 100;
  expect(isWarm(AT + 2, AT - 2)).toBe(true);
  expect(isWarm(AT + COLD.warmR + 2, AT)).toBe(false);
});

test('soldierSpeed carries the cold factor', () => {
  const s = uSpawn('ranger', AT, AT);
  const cold = soldierSpeed(s, 1, 0);
  gFire[cellIdx(AT, AT)] = 100;
  const warm = soldierSpeed(s, 1, 0);
  expect(cold).toBeCloseTo(warm * COLD.spd, 6);
});

test('a wet soldier chills faster at night, floored at COLD.min; a warm spot cancels it', () => {
  G.wet = 0.5;
  expect(coldSpeed(AT, AT)).toBeCloseTo(Math.max(COLD.min, COLD.spd - COLD.wet * 0.5), 6);
  expect(coldSpeed(AT, AT)).toBeLessThan(COLD.spd);
  G.wet = 1;
  expect(coldSpeed(AT, AT)).toBeCloseTo(Math.max(COLD.min, COLD.spd - COLD.wet), 6);
  gFire[cellIdx(AT, AT)] = 100;
  expect(coldSpeed(AT, AT)).toBe(1);
});

test('a soaked soldier on snow is cold by day; a dry one is not; isCold stays night-only', () => {
  G.night = false;
  G.wet = COLD.wetAt;
  expect(isCold()).toBe(false);
  expect(soldierCold()).toBe(true);
  expect(coldSpeed(AT, AT)).toBeCloseTo(Math.max(COLD.min, COLD.spd - COLD.wet * COLD.wetAt), 6);
  G.wet = COLD.wetAt - 0.01;
  expect(coldSpeed(AT, AT)).toBe(1);
  G.wet = 0;
  expect(coldSpeed(AT, AT)).toBe(1);
  G.map = { ...G.map, biome: 'temperate', weather: 'rain' };
  G.wet = 1;
  expect(coldSpeed(AT, AT)).toBe(1);
});
