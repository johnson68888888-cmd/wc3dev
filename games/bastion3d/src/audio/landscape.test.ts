// Exercise the actual layer routing. No audio device is needed.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { SFX_LANDSCAPE } from '../assets/sfx/sfx-landscape.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { SOUNDSCAPE as MIX } from '../data/soundscape.ts';
import { ZTYPE } from '../data/zombies.ts';
import { CAM } from '../render/camera.ts';
import { WX } from '../scenario/scn-state.ts';
import { NEUTRAL_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { allocGrid, CELL, cellIdx, gBlock, gFire, MAP } from '../world/grid.ts';
import { Z, zClear, zSpawn } from '../zombies/zombies.ts';
import { hearCrowd, landscape } from './landscape.ts';
import { Snd } from './sound.ts';
import { forgetCombat, noteCombat } from './surroundings.ts';

vi.mock('../render/camera.ts', () => ({ CAM: { tx: 0, tz: 0 } }));
vi.mock('../world/vision.ts', async (original) => ({
  ...(await original<typeof import('../world/vision.ts')>()),
  explored: (x: number) => x >= 0,
  inSight: (x: number) => x >= 0,
}));

const levels = new Map<string, number>();
function hear(night = false): string[] {
  landscape(true, night);
  return [...levels]
    .filter(([, vol]) => vol > 0)
    .map(([key]) => key)
    .sort();
}

beforeEach(() => {
  allocGrid(DEFAULT_MAP);
  BLD.length = 0;
  zClear();
  G.time = G.scn.surge = G.snow = 0;
  G.scn.wx = WX.none;
  CAM.tx = CAM.tz = 0;
  Snd.on = true;
  vi.spyOn(Snd.layers, 'set').mockImplementation((k, v) => void levels.set(k, v));
});
afterEach(() => {
  Snd.on = false;
  forgetCombat();
  vi.restoreAllMocks();
  levels.clear();
});

test('snow, fog, storms and blood moon take precedence over a clear day or night', () => {
  expect(hear()).toEqual(['air-day']);
  const full = levels.get('air-day');
  expect(hear(true)).toEqual(['air-night']);
  MAP.weather = 'fog';
  expect(hear()).toEqual(['air-day', 'air-wind']);
  expect(levels.get('air-day')).toBeLessThan(full ?? 0);
  MAP.weather = 'rain';
  expect(hear(true)).toEqual(['air-rain']);
  G.scn.wx = WX.blizzard;
  expect(hear()).toEqual(['air-snow']);
  G.scn.wx = WX.none;
  MAP.biome = 'snow';
  MAP.weather = 'clear';
  expect(hear(true)).toEqual(['air-wind']);
  MAP.biome = 'temperate';
  G.scn.surge = 1;
  expect(hear()).toEqual(['air-wind']);
});

test('a single explored stream cell counts, hidden terrain, brood and flames stay silent', () => {
  gBlock[cellIdx(-1, 3)] = CELL.water;
  gFire[cellIdx(-1, 4)] = 1;
  placeBuilding('pool', -6, 0, true).seen = true;
  expect(hear()).toEqual(['air-day']);
  gBlock[cellIdx(1, 3)] = CELL.water;
  gFire[cellIdx(1, 1)] = 1;
  for (let i = 2; i < 14; i++) gBlock[cellIdx(i, 3)] = CELL.tree;
  placeBuilding('pool', 5, 0, true).seen = true;
  expect(hear()).toEqual(['air-day', 'air-fire', 'air-pool', 'air-water', 'air-wood']);
  CAM.tx = 99;
  expect(hear()).toEqual(['air-day']);
});

test('the courtyard changes at sundown, during a siege and after the final attack', () => {
  const b = placeBuilding('house', 1, 3, true);
  expect(hear()).toEqual(['air-day', 'air-town']);
  expect(hear(true)).toEqual(['air-night', 'air-watch']);
  b.hitT = G.time;
  expect(hear(true)).toEqual(['air-siege', 'air-wind']);
  G.time += MIX.clash;
  expect(hear(true)).toEqual(['air-night', 'air-watch']);
  noteCombat(1, 1);
  for (let i = 0; i < 20; i++) noteCombat(MIX.townReach + 3, i % 3);
  expect(hear(true)).toEqual(['air-siege', 'air-wind']);
  b.alive = false;
  expect(hear()).toEqual(['air-wind']);
  G.time += MIX.clash;
  expect(hear()).toEqual(['air-day']);
});

test('only nearby visible members of the horde can replace town voices', () => {
  placeBuilding('cc', 0, 0, true);
  const ally = zSpawn(ZTYPE.walker, 4, 4);
  Z.f[ally] = NEUTRAL_F;
  hearCrowd(ally);
  hearCrowd(zSpawn(ZTYPE.walker, -2, 2));
  hearCrowd(zSpawn(ZTYPE.walker, MIX.hordeReach + 1, 2));
  expect(hear()).toEqual(['air-day', 'air-town']);
  for (let i = 0; i < 10; i++) hearCrowd(zSpawn(ZTYPE.walker, 1, 1));
  expect(hear()).toEqual(['air-horde', 'air-siege', 'air-wind']);
  expect(hear()).toEqual(['air-day', 'air-town']);
});

test('leaving a game fades every bed, including recently added layers', () => {
  hear();
  landscape(false, false);
  expect(levels.size).toBe(Object.keys(SFX_LANDSCAPE).length);
  expect([...levels.values()].every((x) => x === 0)).toBe(true);
});

test('the wildlife falls silent near a large visible fire and returns after it goes out', () => {
  for (let i = 1; i <= 10; i++) gFire[cellIdx(i, 0)] = 1;
  expect(hear()).toEqual(['air-fire']);
  expect(hear(true)).toEqual(['air-fire']);
  gFire.fill(0);
  expect(hear(true)).toEqual(['air-night']);
});
