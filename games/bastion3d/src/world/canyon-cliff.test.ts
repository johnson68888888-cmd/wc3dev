// Fit the canyon art to actual terrain, keeping the ridge path and saved campaign state unchanged.
import { expect, test } from 'vitest';
import type { MapSpec } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { newGame } from '../sim/game.ts';
import { canyonCliffPlacement } from './canyon-cliff.ts';
import { astar } from './flow.ts';
import { blockedAt, CELL, cellIdx, gBlock, gLevel } from './grid.ts';
import { groundY } from './heights.ts';

const canyon = MAP_PRESETS.find((p) => p.id === 'iron_canyon')?.map;
if (!canyon) throw Error('Missing Iron Canyon preset');

test.each([undefined, 0, 1, 2])('the cliff is fitted only to existing hard terrain (start %s)', (start) => {
  const map: MapSpec = start === undefined ? canyon : { ...canyon, spawn: 'center', start };
  newGame(1, 1, map);
  const face = canyonCliffPlacement();
  expect(face).not.toBeNull();
  if (!face) throw Error('Missing real cliff face');
  const { x, z, width, depth } = face;
  expect(depth).toBeLessThan(1);
  for (let dx = -Math.floor(width / 2); dx <= Math.floor(width / 2); dx++) {
    expect(gBlock[cellIdx(x + dx, z)]).toBe(CELL.cliff);
  }
  face.profile.forEach(({ foot, lip }, i) => {
    const at = x + width * (i / (face.profile.length - 1) - 0.5);
    expect(Math.abs(groundY(at, z + lip) - face.y - face.rise)).toBeLessThan(0.032);
    expect(Math.abs(groundY(at, z + foot) - face.y - 0.12)).toBeLessThan(0.032);
  });
  expect(blockedAt(x, z)).toBe(true);
  expect(blockedAt(x, z + 1)).toBe(false);
  expect(gLevel[cellIdx(x, z - 1)]).toBeGreaterThan(gLevel[cellIdx(x, z + 1)]);
  const route = astar(x, z + 1, x, z - 1);
  expect(route).not.toBeNull();
  expect(route?.some(([u, v]) => Math.abs(u - x) > width / 2 || Math.abs(v - z) > 3)).toBe(true);
});

test('the section is regenerated after loading, without changing logical state or custom maps', () => {
  newGame(1, 7, canyon);
  const save = saveGame();
  const hash = stateHash();
  const expected = canyonCliffPlacement();
  newGame(1, 7, { ...canyon, seed: canyon.seed + 1 });
  expect(canyonCliffPlacement()).toBeNull();
  loadGame(save);
  expect(canyonCliffPlacement()).toEqual(expected);
  expect(stateHash()).toBe(hash);
});
