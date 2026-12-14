// Vision grid cache: a refresh that changes nothing keeps visionVer, and the cached building layer gives the same
// grid as a full recompute.
import { expect, test } from 'vitest';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { VISION } from '../data/game.ts';
import { freeNearFp, freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { G } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { HALF } from './grid.ts';
import { vExplored, visionDropBase, visionUpdate, visionVer, vVisible } from './vision.ts';

const C = VISION.cell;
const centre = (k: number): number => (k + 0.5) * C - HALF;

test('static refresh keeps visionVer', () => {
  freshGame();
  placeBuilding('tower', ...freeNearFp('tower', 45, 0), true);
  visionUpdate();
  const ver = visionVer;
  visionUpdate();
  visionUpdate();
  expect(visionVer).toBe(ver);
});

test('a soldier crossing a vision cell bumps visionVer once; a move inside a cell does not', () => {
  freshGame(true);
  const k = Math.floor((HALF + 50) / C);
  const s = uSpawn('ranger', centre(k), centre(Math.floor(HALF / C)));
  visionUpdate();
  const ver = visionVer;
  s.x += 0.2;
  visionUpdate();
  expect(visionVer).toBe(ver);
  s.x = centre(k + 3);
  visionUpdate();
  expect(visionVer).toBe(ver + 1);
  visionUpdate();
  expect(visionVer).toBe(ver + 1);
});

/** One seeded random world change: a soldier jumps, a building appears, dies, burns or heals, or night flips. */
function mutate(rnd: () => number): void {
  const keys: BuildingKey[] = ['tower', 'house', 'wall'];
  const k = rnd();
  const pick = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
  if (k < 0.5) {
    const s = pick(SOL);
    s.x = (rnd() - 0.5) * 2 * (HALF - 8);
    s.z = (rnd() - 0.5) * 2 * (HALF - 8);
  } else if (k < 0.6) {
    placeBuilding(pick(keys), ...freeNearFp('tower', (rnd() - 0.5) * 90, (rnd() - 0.5) * 90), true);
  } else if (k < 0.7) {
    const b = pick(BLD);
    if (b.alive && b.def.key !== 'cc') bDestroy(b, true);
  } else if (k < 0.8) {
    G.night = !G.night;
  } else if (k < 0.9) {
    const b = pick(BLD);
    if (b.alive) b.hp = rnd() < 0.5 ? b.mhp : b.mhp * 0.1;
  }
}

test('matches full recompute over 200 random steps (soldiers, buildings, night, burning)', () => {
  freshGame();
  let seed = 12345;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 200; i++) {
    mutate(rnd);
    visionUpdate();
    const vis = vVisible.slice();
    const exp = vExplored.slice();
    visionDropBase();
    visionUpdate();
    expect(vVisible, `step ${i}`).toEqual(vis);
    expect(vExplored, `step ${i}`).toEqual(exp);
  }
});

test('save / load restores the grid and the next refresh keeps it', () => {
  freshGame();
  visionUpdate();
  const vis = vVisible.slice();
  const exp = vExplored.slice();
  loadGame(saveGame());
  expect(vVisible).toEqual(vis);
  expect(vExplored).toEqual(exp);
  const ver = visionVer;
  visionUpdate();
  expect(vVisible).toEqual(vis);
  expect(visionVer).toBe(ver);
});
