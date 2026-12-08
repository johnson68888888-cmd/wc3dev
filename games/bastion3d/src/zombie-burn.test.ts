// Burning zombies: fire rain / flare ground ignites, damage over BURN.dur, spread to near neighbours, put out on
// flooded ground; the status shows in the zombie status list.
import { beforeEach, expect, test } from 'vitest';
import { dmgMul } from './data/damage.ts';
import { SKILL } from './data/skills.ts';
import { BURN, STATUS, Z_STATUS } from './data/status.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { gHeight, NN } from './grid.ts';
import { cornerHeights } from './heights.ts';
import { heroArea } from './hero-area.ts';
import { loadGame, saveGame } from './save.ts';
import { zStatusAdd, zStatusLeft } from './status.ts';
import { freshGame } from './test-fixtures.ts';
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
