// Ground reachability, spacing, reproducibility and ownership on seeded random maps.
import { expect, test } from 'vitest';
import { OUTPOSTS, WILDLIFE } from '../data/frontier.ts';
import { DEFAULT_MAP, MAP_SIZES, type MapSize, type MapSpec } from '../data/map.ts';
import { MAP_SITE, RIM as R } from '../data/map-layer.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { rngStates } from '../sim/sim-rng.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { astar } from '../world/flow.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { CELL, cellIdx, gBlock, HALF, N } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { gSite, LAYER } from './layer-gen.ts';
import { placeRim, restoreRim } from './rim.ts';
import { freshScn } from './scn-state.ts';

test('placing landmarks consumes no simulation draws and changes no terrain or occupied cells', () => {
  newGame(1, 7);
  const before = G.scn.rim;
  const cells = gBlock.slice();
  const streams = rngStates();
  G.scn = freshScn();
  restoreRim();
  placeRim();
  expect(G.scn.rim).toEqual(before);
  expect(rngStates()).toEqual(streams);
  expect(gBlock).toEqual(cells);
});

function found(map: MapSpec): void {
  newGame(1, 3, map);
  if (G.founded) return;
  expect(LAYER.sites).toHaveLength(LAYER.fixed);
  const [x, z] = findRecommendedBase();
  expect(command({ t: 'foundBase', x, z })).toBe('');
}
function check(map: MapSpec): void {
  const why = JSON.stringify(map);
  expect(LAYER.sites, why).toHaveLength(LAYER.fixed + R.count[map.size]);
  if (map.size === 'vast') {
    const present = LAYER.doc?.sites.map((d) => d.appearance ?? d.kind);
    expect(present, why).toEqual(expect.arrayContaining([...R.kinds, 'campfire', 'wreck', ...Object.keys(OUTPOSTS)]));
    expect(G.furnace, why).not.toBeNull();
    expect(
      G.camps
        .filter((c) => c.wild)
        .map((c) => c.wild)
        .sort(),
      why,
    ).toEqual(Object.keys(WILDLIFE).sort());
  }
  const s = SOL[0];
  for (const [j, p] of LAYER.sites.slice(LAYER.fixed).entries()) {
    const k = j + LAYER.fixed;
    const { x, z } = p;
    expect(Math.max(Math.abs(x), Math.abs(z)), why).toBeGreaterThanOrEqual(HALF * R.outer);
    expect(Math.hypot(x - G.campX, z - G.campZ), why).toBeGreaterThanOrEqual(R.walk);
    for (const c of G.camps) expect(Math.hypot(x - c.x, z - c.z), why).toBeGreaterThanOrEqual(R.campGap);
    if (j)
      expect(Math.hypot(x - LAYER.sites[LAYER.fixed].x, z - LAYER.sites[LAYER.fixed].z), why).toBeGreaterThanOrEqual(
        R.apart,
      );
    const kind = G.scn.rim[j].kind;
    expect(gBlock[cellIdx(x, z)], why).toBe(kind === 'trap' ? CELL.free : CELL.site);
    expect(gSite[cellIdx(x, z)]).toBe(k + 1);
    const end = astar(s.x, s.z, x, z, N * N)?.at(-1);
    expect(end, why).toBeDefined();
    if (!end) continue;
    expect(gBlock[cellIdx(...end)]).toBe(CELL.free);
    expect(Math.hypot(end[0] - x, end[1] - z), why).toBeLessThan(kind === 'cache' ? MAP_SITE.cache.r : MAP_SITE.r);
  }
}

// Give each generated world its own timeout. Sixteen large worlds in one case can exceed 30 s.
const samples = (Object.keys(MAP_SIZES) as MapSize[]).flatMap((size) =>
  Array.from({ length: 16 }, (_, i) => ({ size, i })),
);
test.each(samples)(
  'seeded outer objectives on $size sample $i',
  ({ size, i }) => {
    const map: MapSpec = {
      ...DEFAULT_MAP,
      size,
      seed: 123 + i,
      trees: i % 2 ? 'lush' : 'normal',
      water: (['none', 'lakes', 'sea'] as const)[i % 3],
      relief: (['flat', 'ridge', 'highland', 'citadel'] as const)[(i + (i >> 2)) % 4],
      spawn: (['pick', 'random', 'center', 'edge'] as const)[i % 4],
    };
    found(map);
    check(map);
  },
  30000,
);

test('restart and load restore the same markers and capture state', () => {
  const map = { ...DEFAULT_MAP, spawn: 'pick', size: 'large' } as const;
  found(map);
  const sites = structuredClone(LAYER.sites);
  const doc = LAYER.doc;
  found(map);
  expect(LAYER.sites).toEqual(sites);
  expect(LAYER.doc).toEqual(doc);
  Z.n = 0;
  const k = doc?.sites.findIndex((s) => s.kind !== 'cache') ?? -1;
  uSpawn('ranger', sites[k].x, sites[k].z);
  runSim(MAP_SITE.takeT + 1);
  expect(G.scn.own[k]).toBe(1);
  const save = saveGame();
  const hash = stateHash();
  newGame(1);
  loadGame(save);
  expect(stateHash()).toBe(hash);
  expect(LAYER.sites).toEqual(sites);
  expect(LAYER.doc).toEqual(doc);
  expect(gSite[G.scn.rim[0].cell]).toBe(LAYER.fixed + 1);
});
