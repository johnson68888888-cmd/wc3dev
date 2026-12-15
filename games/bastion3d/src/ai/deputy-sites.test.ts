// Site slices, fair terrain scores and route checks on synthetic bottlenecks.
import { beforeEach, expect, test } from 'vitest';
import { BLD, footprint, placeBuilding } from '../buildings/buildings.ts';
import { CITY, DEPUTY } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { freshGame, runSim, wallRing } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { uSpawn } from '../units/units.ts';
import { CELL, cellIdx, gBlock, gLevel, gWide, HALF, LAYOUT, terrData } from '../world/grid.ts';
import { vExplored, vVisible } from '../world/vision.ts';
import { playerDeputy } from './control-state.ts';
import { keepsRoutes } from './deputy-routes.ts';
import { beginSites, bestSite, fixedSite } from './deputy-sites.ts';
import { senseHome } from './own-view.ts';

beforeEach(() => {
  freshGame(true);
  command({ t: 'deputy', on: true, level: 2 });
  senseHome();
  beginSites();
});

test('the whole think shares a fixed evaluation budget, even for illegal cells', () => {
  bestSite('tower', CITY.slice - 1, 0);
  expect(fixedSite(BDEF.house, 8, 8)).toBe(true);
  expect(fixedSite(BDEF.house, 8, 8)).toBe(false);
  beginSites();
  expect(fixedSite(BDEF.house, 8, 8)).toBe(true);
});

test('every direction keeps the central sally gap', () => {
  for (let offset = -1; offset <= 1; offset++)
    for (const sign of [-1, 1]) {
      expect(fixedSite(BDEF.wall, 0.5 + sign * 9, 0.5 + offset)).toBe(false);
      expect(command({ t: 'blueprint', op: 'add', key: 'wall', x: 0.5 + sign * 9, z: 0.5 + offset })).toBe('noRoute');
      expect(fixedSite(BDEF.wall, 0.5 + offset, 0.5 + sign * 9)).toBe(false);
    }
});

test('the final two cells in an off-axis exit cannot be narrowed or closed by a wall or a building', () => {
  wallRing(
    'wall',
    HALF - 8,
    HALF - 8,
    HALF + 8,
    HALF + 8,
    (x, z) => x === HALF + 8 && (z === HALF + 4 || z === HALF + 5),
  );
  expect(fixedSite(BDEF.wall, 8.5, 4.5)).toBe(false);
  expect(fixedSite(BDEF.tower, 8, 5)).toBe(false);
  expect(command({ t: 'blueprint', op: 'add', key: 'wall', x: 8.5, z: 4.5 })).toBe('');
  runSim(DEPUTY.think * 2);
  expect(gBlock[cellIdx(8.5, 4.5)]).toBe(CELL.free);
  expect(gBlock[cellIdx(8.5, 5.5)]).toBe(CELL.free);
  placeBuilding('wall', 8.5, 4.5, true);
  expect(keepsRoutes(BDEF.wall, footprint(BDEF.wall, 8.5, 5.5))).toBe(false);
});

test('a barracks door and occupied cells remain open', () => {
  const b = placeBuilding('barracks', -8, -8, true);
  expect(fixedSite(BDEF.wall, b.x + 0.5, -5.5)).toBe(false);
  uSpawn('ranger', 7.5, 7.5);
  expect(fixedSite(BDEF.tower, 8, 8)).toBe(false);
});

test('an unseen square is never chosen, even with territory and resources', () => {
  vVisible.fill(0);
  expect(bestSite('tower', CITY.slice, 0)).toBeNull();
  expect(command({ t: 'blueprint', op: 'add', key: 'house', x: 8, z: 8 })).toBe('');
  expect(fixedSite(BDEF.house, 8, 8, true)).toBe(false);
  expect(BLD).toHaveLength(1);
});

test('high ground beats the last attack side, layout and territory invalidate the choice', () => {
  playerDeputy().sides = 1;
  const tower = () => bestSite('tower', CITY.sector, 0);
  expect(tower()?.cx).toBeGreaterThan(0);
  const west = cellIdx(-6, 5);
  gLevel[west] = 2;
  LAYOUT.ver++;
  beginSites();
  expect(tower()?.cx).toBe(-6);
  gLevel[west] = 0;
  terrData[west] = 0;
  LAYOUT.terrVer++;
  beginSites();
  expect(tower()?.cx).toBeGreaterThan(0);
});

test('a narrow neck on the wide road favors the tower overlooking it', () => {
  const c = cellIdx(-6, 5);
  gWide[c] = 1;
  gWide[cellIdx(-6, 5 + CITY.probe)] = 0;
  gWide[cellIdx(-6, 5 - CITY.probe)] = 0;
  expect(bestSite('tower', CITY.sector, 0)?.cx).toBe(-6);
  gWide[cellIdx(-6, 5 + CITY.probe)] = 1;
  gWide[cellIdx(-6, 5 - CITY.probe)] = 1;
});

test('a productive sawmill and a shore dock use scouted resources only', () => {
  vVisible.fill(1);
  vExplored.fill(1);
  for (let z = -11; z <= -5; z++) gBlock[cellIdx(17.5, z)] = CELL.tree;
  gBlock[cellIdx(-17.5, 4.5)] = CELL.water;
  expect(bestSite('saw', CITY.sector, 0)?.cx).toBeGreaterThan(0);
  expect(bestSite('dock', CITY.sector, 0)?.cx).toBeLessThan(0);
  vExplored.fill(0);
  expect(bestSite('saw', CITY.sector, 0)).toBeNull();
  expect(bestSite('dock', CITY.sector, 0)).toBeNull();
});
