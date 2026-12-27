// Burning zombies: fire rain / flare ground ignites, damage over BURN.dur, spread to near neighbours, put out on
// flooded ground; the status shows in the zombie status list.
import { beforeEach, expect, test } from 'vitest';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { dmgMul } from '../data/damage.ts';
import { SKILL } from '../data/skills.ts';
import { BURN, STATUS, Z_STATUS } from '../data/status.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { WET_RULE } from '../data/wetness.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { findSpot, freshGame } from '../dev/test-fixtures.ts';
import { bBurning } from '../fire/building-fire.ts';
import { heroArea } from '../heroes/hero-area.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { CELL, cellIdx, gBlock, gFire, gHeight, N, NN } from '../world/grid.ts';
import { cornerHeights } from '../world/heights.ts';
import { zStatusAdd, zStatusLeft, zStatusStep } from './status.ts';
import { zUpdate } from './zombie-step.ts';
import { Z, zIndex, zSpawn } from './zombies.ts';

const DT = 0.05;
const run = (s: number): void => {
  for (let n = 0; n < Math.round(s / DT); n++) zUpdate(DT);
};
const alone = (x: number, z: number): number => {
  const i = zSpawn(ZTYPE.walker, x, z);
  Z.hp[i] = Z.mhp[i] = 1e6;
  zIndex();
  return i;
};

beforeEach(() => {
  newGame(1, 5);
  freshGame(true);
});

test('stun holds slow for its entire last tick while burning runs independently', () => {
  const i = alone(0, 0);
  zStatusAdd(i, 'slow', 2);
  zStatusAdd(i, 'stun', DT / 2);
  zStatusAdd(i, 'burn', 1);
  zStatusStep(i, DT);
  expect(Z.stun[i]).toBeLessThanOrEqual(0);
  expect(Z.slow[i]).toBe(2);
  expect(Z.burn[i]).toBeCloseTo(1 - DT);
  zStatusStep(i, DT);
  expect(Z.slow[i]).toBeCloseTo(2 - DT);
  expect(Z.burn[i]).toBeCloseTo(1 - 2 * DT);
});

test('flare ground (heroArea with burn) ignites the zombies in it for BURN.dur', () => {
  const a = alone(0, 0);
  const b = alone(SKILL.flare.r[0] + 5, 0);
  heroArea(0, 0, SKILL.flare.r[0], 0, 0, 0, 'chaos', BURN.dur);
  expect(zStatusLeft(a, 'burn')).toBe(BURN.dur);
  expect(zStatusLeft(b, 'burn')).toBe(0);
});

test('a burning zombie takes BURN.dps × BURN.dur in total, then stops', () => {
  const i = alone(0, 0);
  const hp = Z.hp[i];
  zStatusAdd(i, 'burn', BURN.dur);
  run(BURN.dur + 1);
  const lost = hp - Z.hp[i];
  const total = BURN.dps * BURN.dur * dmgMul(BURN.atk, ZT[ZTYPE.walker].armorType);
  expect(lost).toBeGreaterThan(total * 0.85);
  expect(lost).toBeLessThanOrEqual(total * 1.01);
  const after = Z.hp[i];
  run(2);
  expect(Z.hp[i]).toBe(after);
  expect(zStatusLeft(i, 'burn')).toBeLessThanOrEqual(0);
});

test('burn runs on while stunned', () => {
  const i = alone(0, 0);
  zStatusAdd(i, 'stun', 100);
  zStatusAdd(i, 'burn', BURN.dur);
  run(1);
  expect(zStatusLeft(i, 'burn')).toBeLessThan(BURN.dur - 0.9);
});

test('it spreads to a neighbour within BURN.radius and not to one beyond', () => {
  const src = alone(0, 0);
  const near = alone(BURN.radius * 0.5, 0);
  const far = alone(BURN.radius * 4, 0);
  for (const i of [src, near, far]) zStatusAdd(i, 'stun', 1e6);
  zStatusAdd(src, 'burn', 100);
  let lit = 0;
  for (let n = 0; n < 400 && !lit; n++) {
    run(DT);
    lit = zStatusLeft(near, 'burn');
  }
  expect(lit).toBeGreaterThan(0);
  expect(zStatusLeft(far, 'burn')).toBe(0);
});

test('low flooded ground puts it out', () => {
  const wet = alone(20, 0);
  for (let c = 0; c < NN; c++) gHeight[c] = BURN.douse - 0.1;
  cornerHeights();
  zStatusAdd(wet, 'burn', BURN.dur);
  run(0.2);
  expect(zStatusLeft(wet, 'burn')).toBe(0);
});

test('rain floods higher ground than clear weather', () => {
  const y = (BURN.douse + BURN.rainDouse) / 2;
  for (let c = 0; c < NN; c++) gHeight[c] = y;
  cornerHeights();
  const i = alone(0, 0);
  G.map = { ...G.map, weather: 'clear' };
  zStatusAdd(i, 'burn', BURN.dur);
  run(0.2);
  expect(zStatusLeft(i, 'burn')).toBeGreaterThan(0);
  G.map = { ...G.map, weather: 'rain' };
  run(0.2);
  expect(zStatusLeft(i, 'burn')).toBe(0);
});

test('it is a zombie status and survives save / load', () => {
  const i = alone(0, 0);
  zStatusAdd(i, 'burn', 3);
  expect(Z_STATUS).toContain('burn');
  expect(STATUS.burn.on).toBe('zombie');
  loadGame(saveGame());
  expect(zStatusLeft(0, 'burn')).toBe(3);
});

/**
 * Burn ticks a stunned zombie at (0.5, 0.5) spends beside a lone tree; counts the tree's ignitions, putting it out each
 * time.
 */
function treeIgnitions(burning: boolean, tree: boolean, ticks: number, weather: 'clear' | 'rain' = 'clear'): number {
  newGame(1, 5);
  freshGame(true);
  G.map = { ...G.map, weather };
  for (let c = 0; c < NN; c++) gHeight[c] = 0;
  cornerHeights();
  const c = cellIdx(0.5, 0.5);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) gBlock[c + dz * N + dx] = CELL.free;
  gFire.fill(0);
  if (tree) gBlock[c + 1] = CELL.tree;
  const i = alone(0.5, 0.5);
  zStatusAdd(i, 'stun', 1e6);
  if (burning) zStatusAdd(i, 'burn', 100);
  let n = 0;
  for (let t = 0; t < ticks; t++) {
    run(BURN.tick);
    n += +(gFire[c + 1] > 0);
    if (burning) zStatusAdd(i, 'burn', 100);
    gFire.fill(0);
  }
  return n;
}

test('a burning zombie lights the tree beside it over enough ticks', () => {
  expect(treeIgnitions(true, true, 200)).toBeGreaterThan(0);
});

test('no tree in the 3x3, nothing lit; an unburning zombie lights nothing', () => {
  expect(treeIgnitions(true, false, 200)).toBe(0);
  expect(gFire.every((v) => v === 0)).toBe(true);
  expect(treeIgnitions(false, true, 200)).toBe(0);
});

test('rain lowers the tree-lighting rate by its fireSpread', () => {
  const ticks = 2000;
  const clear = treeIgnitions(true, true, ticks);
  const rain = treeIgnitions(true, true, ticks, 'rain');
  expect(clear / ticks).toBeGreaterThan(BURN.treeLight * 0.6);
  expect(rain).toBeGreaterThan(0);
  expect(rain).toBeLessThan(clear * (WEATHER_SIM.rain.fireSpread + 0.3));
});

/** Places a finished building, stands a stunned burning zombie against its east edge; returns both. */
function zombieBeside(key: BuildingKey, weather: 'clear' | 'rain'): [Building, number] {
  freshGame(true);
  G.map = { ...G.map, weather };
  const [x, z] = findSpot(key, 8);
  const b = placeBuilding(key, x, z, true);
  const i = alone(b.x + b.def.w / 2 + 0.3, b.z);
  zStatusAdd(i, 'stun', 1e6);
  return [b, i];
}

/** Burn ticks until b burns (or `max`), keeping the zombie alight. */
function ticksToIgnite(b: Building, i: number, max: number): number {
  for (let t = 1; t <= max; t++) {
    zStatusAdd(i, 'burn', 100);
    run(BURN.tick);
    if (bBurning(b)) return t;
  }
  return Number.POSITIVE_INFINITY;
}

test('a burning zombie beside a wooden house ignites it after bldHeat x flammable adds up to igniteHeat', () => {
  const [b, i] = zombieBeside('house', 'clear');
  const need = Math.ceil(BLD_RULES.igniteHeat / (BURN.bldHeat * (b.def.flammable ?? 0)));
  const t = ticksToIgnite(b, i, need * 3);
  expect(t).toBeGreaterThanOrEqual(need);
  expect(t).toBeLessThanOrEqual(need + 1);
});

test('stone buildings (not flammable) and a zombie that is not burning leave buildings alone', () => {
  const [stone, i] = zombieBeside('cc', 'clear');
  expect(ticksToIgnite(stone, i, 40)).toBe(Number.POSITIVE_INFINITY);
  expect(stone.heat).toBe(0);
  const [house] = zombieBeside('house', 'clear');
  run(BURN.tick * 40);
  expect(house.heat).toBe(0);
});

test('rain slows the zombie heating a building by the weather fireHeat', () => {
  const [b, i] = zombieBeside('house', 'clear');
  const clear = ticksToIgnite(b, i, 100);
  const [r, j] = zombieBeside('house', 'rain');
  const rain = ticksToIgnite(r, j, 100);
  expect(rain).toBeGreaterThan(clear);
  expect(rain).toBeLessThanOrEqual(Math.ceil(clear / WEATHER_SIM.rain.fireHeat) + 1);
});

test('wet ground cuts the zombie heating a building by 1 - WET_RULE.heat', () => {
  const heatAfterOneTick = (wet: number): number => {
    const [b, i] = zombieBeside('house', 'clear');
    G.wet = wet;
    zStatusAdd(i, 'burn', 100);
    run(BURN.tick);
    return b.heat;
  };
  const dry = heatAfterOneTick(0);
  const wet = heatAfterOneTick(1);
  expect(dry).toBeGreaterThan(0);
  expect(wet).toBeCloseTo(dry * (1 - WET_RULE.heat), 6);
});
