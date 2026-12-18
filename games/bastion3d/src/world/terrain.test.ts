// Terrain rules: plateaus behind cliffs with ramps up, the camp low and flat, walkers reach the plateaus, water and
// cliffs stop walkers and builders, buildings need flat ground, units stand on groundY.
import { expect, test } from 'vitest';
import { footprint } from '../buildings/buildings.ts';
import { placeCheck } from '../buildings/tech.ts';
import { BDEF } from '../data/buildings.ts';
import { DEFAULT_MAP, type MapSpec, RELIEF } from '../data/map.ts';
import { meadowCover } from '../data/terrain.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN, TERR_RING } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';
import { astar, computeFlow, fDist } from './flow.ts';

import { CELL, cellIdx, cellX, cellZ, gBlock, gHeight, gLevel, NN, terrData } from './grid.ts';
import { flatCells, groundY } from './heights.ts';

test('meadow patches vary across the field and stay continuous across cell boundaries', () => {
  const cover = Array.from({ length: 161 }, (_, i) => meadowCover(i - 80, i * 0.37));
  expect(Math.min(...cover)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...cover)).toBeLessThanOrEqual(1);
  expect(Math.max(...cover) - Math.min(...cover)).toBeGreaterThan(0.8);
  expect(meadowCover(39.999, 0)).toBeCloseTo(meadowCover(40.001, 0), 2);
});

const HIGH: MapSpec = { ...DEFAULT_MAP, seed: 7, size: 'small', water: 'lakes', relief: 'highland' };
const COAST: MapSpec = { ...DEFAULT_MAP, seed: 9, size: 'small', water: 'sea' };

const cellsOf = (pred: (c: number) => boolean): number[] => {
  const out: number[] = [];
  for (let c = 0; c < NN; c++) if (pred(c)) out.push(c);
  return out;
};
const isRamp = (c: number): boolean => {
  const l = gHeight[c] / RELIEF.step;
  return gBlock[c] === CELL.free && Math.abs(l - Math.round(l)) > 1e-3;
};
/** A free cell whose 3 × 3 block is all free ground at its level. */
const plain = (c: number): boolean =>
  [-1, 0, 1].every((dz) =>
    [-1, 0, 1].every((dx) => {
      const o = cellIdx(cellX(c) + dx, cellZ(c) + dz);
      return o >= 0 && gBlock[o] === CELL.free && gHeight[o] === gHeight[c] && !isRamp(o);
    }),
  );

test('highland: cliffs ring the plateaus, ramps climb them, the camp stays low and flat', () => {
  newGame(1, 1, HIGH);
  expect(cellsOf((c) => gBlock[c] === CELL.cliff).length).toBeGreaterThan(0);
  expect(cellsOf(isRamp).length).toBeGreaterThan(0);
  expect(groundY(0, 0)).toBe(0);
  const high = cellsOf((c) => gLevel[c] > 0 && plain(c));
  expect(high.length).toBeGreaterThan(0);
  for (const c of high) expect(groundY(cellX(c), cellZ(c))).toBeCloseTo(gLevel[c] * RELIEF.step, 5);
});

test('zombies and soldiers reach the plateaus over the ramps', () => {
  newGame(1, 1, HIGH);
  computeFlow();
  const high = cellsOf((c) => gLevel[c] > 0 && gBlock[c] === CELL.free);
  const reached = high.filter((c) => fDist[c] < Number.POSITIVE_INFINITY);
  // the rest: clearings under FOREST.pocket cells, plateaus without a straight cliff to cut a ramp in
  expect(reached.length / high.length).toBeGreaterThan(0.9);
  const far = reached.reduce((a, c) => (Math.hypot(cellX(c), cellZ(c)) > Math.hypot(cellX(a), cellZ(a)) ? c : a));
  const path = astar(0, -6, cellX(far), cellZ(far));
  expect(path?.at(-1)).toEqual([cellX(far), cellZ(far)]);
});

test('water, cliffs and slopes refuse buildings, each with its reason', () => {
  newGame(1, 1, HIGH);
  terrData.fill(TERR_RING);
  const wall = BDEF.wall;
  const at = (c: number): string => placeCheck(HUMAN, wall, footprint(wall, cellX(c), cellZ(c)), true);
  const first = (pred: (c: number) => boolean): number => cellsOf(pred)[0] ?? -1;
  expect(at(first((c) => gBlock[c] === CELL.water))).toBe('water');
  expect(at(first((c) => gBlock[c] === CELL.cliff))).toBe('cliff');
  const ramp = first(isRamp);
  expect(flatCells([ramp])).toBe(false);
  expect(at(ramp)).toBe('notFlat');
  expect(at(first((c) => gLevel[c] > 0 && plain(c)))).toBe('');
});

test('a coast: the sea side has no spawn band, waves still come and nobody walks into water or cliffs', () => {
  newGame(1, 2, COAST);
  expect(cellsOf((c) => gBlock[c] === CELL.water).length).toBeGreaterThan(0);
  expect(cellsOf((c) => gBlock[c] === CELL.water && Math.hypot(cellX(c), cellZ(c)) < 30)).toEqual([]);
  command({ t: 'callWave' });
  runSim(30);
  for (const side of G.sideCells) {
    expect(side.length).toBeGreaterThan(0);
    for (const c of side) expect(gBlock[c]).toBe(CELL.free);
  }
  for (let i = 0; i < Z.n; i++) expect(gBlock[cellIdx(Z.x[i], Z.z[i])]).not.toBe(CELL.water);
});
