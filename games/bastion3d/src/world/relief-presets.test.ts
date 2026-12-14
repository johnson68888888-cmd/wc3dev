// Structured RTS highland layouts (highland / citadel / ridge), spacious flat base recommendation & 10 curated maps.
import { expect, test } from 'vitest';
import { DEFAULT_MAP, LOBBY_DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { findMapPreset, MAP_PRESETS } from '../data/map-presets.ts';
import { loadingMapTitle } from '../hud/loading-tips.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { findRecommendedBase } from './found-base.ts';
import { CELL, cellIdx, gBlock, gLevel, N, NN } from './grid.ts';

/** Fraction of cells within `rad` m of (x, z) that are flat walkable/clearable ground at the exact same level. */
function flatAreaRatio(x: number, z: number, rad: number): number {
  const c0 = cellIdx(x, z);
  const lv = gLevel[c0];
  let ok = 0;
  let tot = 0;
  for (let dz = -rad; dz <= rad; dz++) {
    for (let dx = -rad; dx <= rad; dx++) {
      if (dx * dx + dz * dz > rad * rad) continue;
      tot++;
      const c = cellIdx(x + dx, z + dz);
      if (c >= 0 && gLevel[c] === lv && (gBlock[c] === CELL.free || gBlock[c] === CELL.tree)) ok++;
    }
  }
  return tot > 0 ? ok / tot : 0;
}

test('10 curated maps have unique ids/names, match findMapPreset, and preset 0 equals LOBBY_DEFAULT_MAP', () => {
  expect(MAP_PRESETS.length).toBe(10);
  expect(new Set(MAP_PRESETS.map((p) => p.id)).size).toBe(10);
  expect(new Set(MAP_PRESETS.map((p) => p.name)).size).toBe(10);
  expect(MAP_PRESETS[0].map).toEqual(LOBBY_DEFAULT_MAP);
  for (const p of MAP_PRESETS) {
    expect(findMapPreset(p.map)?.id).toBe(p.id);
    expect(loadingMapTitle(p.map)).toBe(p.name);
  }
});

test.each(MAP_PRESETS)('preset $id ($name) generates cleanly and recommends a spacious buildable base', (preset) => {
  newGame(1, 3, preset.map);
  const [bx, bz] = findRecommendedBase();
  const ratio = flatAreaRatio(bx, bz, 10);
  expect(ratio).toBeGreaterThanOrEqual(0.75);
  if (preset.map.relief !== 'flat') {
    const bc = cellIdx(bx, bz);
    expect(gLevel[bc]).toBeGreaterThanOrEqual(1);
  }
  expect(command({ t: 'foundBase', x: bx, z: bz })).toBe('');
  expect(G.founded).toBe(true);
  expect(G.camps.length).toBeGreaterThan(0);
});

test('citadel builds a commanding Lv2 central keep encircled by a wide Lv1 bailey', () => {
  const m: MapSpec = { ...DEFAULT_MAP, seed: 3108, size: 'large', spawn: 'pick', relief: 'citadel' };
  newGame(1, 1, m);
  expect(gLevel[cellIdx(0, 0)]).toBe(2);
  expect(flatAreaRatio(0, 0, 12)).toBeGreaterThan(0.9);
  let lv1 = 0;
  let lv2 = 0;
  for (let c = 0; c < NN; c++) {
    if (gLevel[c] === 1 && gBlock[c] !== CELL.cliff) lv1++;
    else if (gLevel[c] === 2 && gBlock[c] !== CELL.cliff) lv2++;
  }
  expect(lv2).toBeGreaterThan(1000);
  expect(lv1).toBeGreaterThan(3000);
});

test('ridge leaves a clean open central canyon crossroads while flanking it with terraced wings', () => {
  const m: MapSpec = { ...DEFAULT_MAP, seed: 4219, size: 'large', spawn: 'pick', relief: 'ridge' };
  newGame(1, 1, m);
  expect(gLevel[cellIdx(0, 0)]).toBe(0);
  expect(flatAreaRatio(0, 0, 10)).toBeGreaterThan(0.95);
  let lv1 = 0;
  let lv2 = 0;
  for (let c = 0; c < NN; c++) {
    if (gLevel[c] === 1) lv1++;
    else if (gLevel[c] === 2) lv2++;
  }
  expect(lv1).toBeGreaterThan(5000);
  expect(lv2).toBeGreaterThan(1000);
  // outer spawn border stays strictly low ground
  for (let i = 0; i < N; i += 4) {
    expect(gLevel[i]).toBe(0);
    expect(gLevel[(N - 1) * N + i]).toBe(0);
  }
});
