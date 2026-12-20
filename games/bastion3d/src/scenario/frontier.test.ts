// Full-size fronts and custom maps share the same landmarks, encounters and playable contracts.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { trainingList, trainStep } from '../buildings/train.ts';
import { JEWELS } from '../data/forge.ts';
import { HIRES, OUTPOSTS, WILDLIFE } from '../data/frontier.ts';
import { FRONTS } from '../data/fronts.ts';
import { DEFAULT_MAP, MAX_MAP_EDGE } from '../data/map.ts';
import { MAP_SITE, RIM } from '../data/map-layer.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { uOrder } from '../units/unit-orders.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { groundRegion } from '../world/flow.ts';
import { CAMP, CELL, cellIdx, gBlock, N } from '../world/grid.ts';
import { zClear, zIndex } from '../zombies/zombies.ts';
import { LAYER } from './layer-gen.ts';
import { siteApproach } from './site-approach.ts';
import { raidSite, siteStep } from './sites.ts';

const fronts = MAP_PRESETS.flatMap((p) =>
  FRONTS[p.map.seed].bases.map((_, start) => ({ name: p.name, map: { ...p.map, start } })),
);
const cases = [...fronts, { name: 'custom', map: DEFAULT_MAP }];
test.each(cases)('$name start $map.start has a reachable full roster in dense forest', ({ map }) => {
  newGame(1, 5, { ...map, size: 'vast', spawn: 'center', trees: 'lush', fog: 'off' });
  expect(MAX_MAP_EDGE).toBe(512);
  expect(N).toBe(512);
  const doc = LAYER.doc;
  if (!doc) throw Error('No map');
  const keys = doc.sites.map((s) => s.appearance ?? s.kind);
  expect(keys).toEqual(expect.arrayContaining([...RIM.kinds, 'campfire', 'wreck', ...Object.keys(OUTPOSTS)]));
  expect(keys.filter((k) => k === 'gate')).toHaveLength(2);
  expect(G.furnace).not.toBeNull();
  expect(
    G.camps
      .filter((c) => c.wild)
      .map((c) => c.wild)
      .sort(),
  ).toEqual(Object.keys(WILDLIFE).sort());
  expect(G.camps.find((c) => c.wild === 'wolf')?.left).toBe(3);
  const s = SOL[0];
  for (const [i, p] of LAYER.sites.entries()) {
    const c = cellIdx(p.x, p.z);
    if (doc.sites[i].kind === 'trap') continue;
    expect(gBlock[c], keys[i]).toBe(CELL.site);
    expect(siteApproach(c, s.x, s.z, s.f), keys[i]).toBeGreaterThanOrEqual(0);
  }
  for (const [i, c] of G.camps.entries()) {
    if (!c.wild && G.furnace?.camp !== i) continue;
    expect(groundRegion(cellIdx(c.x, c.z)), c.wild ?? 'guardian').toBe(groundRegion(cellIdx(s.x, s.z)));
  }
});
function start() {
  const map = MAP_PRESETS.find((p) => p.map.seed === 11808)?.map;
  if (!map) throw Error('Missing plains');
  newGame(1, 1, { ...map, start: 0, spawn: 'center', fog: 'off' });
  expect(N).toBe(512);
}
test('a custom capital on top of an encounter relocates the pack instead of removing it', () => {
  newGame(1, 5, { ...DEFAULT_MAP, size: 'vast', spawn: 'pick' });
  const k = LAYER.doc?.camps.findIndex((c) => c.wild === 'wolf') ?? -1;
  const p = LAYER.camps[k];
  expect(command({ t: 'foundBase', x: Math.round(p.x), z: Math.round(p.z) })).toBe('');
  expect(G.camps[G.scn.camp[k]]?.wild).toBe('wolf');
  const moved = G.camps[G.scn.camp[k]];
  expect(Math.hypot(moved.x - CAMP.x, moved.z - CAMP.z)).toBeGreaterThan(30);
});
test('save and replay restore camps, landmarks and solid footprints', () => {
  start();
  const before = stateHash();
  const save = saveGame();
  const spots = LAYER.sites.slice();
  const block = gBlock.slice();
  runSim(1);
  const after = stateHash();
  newGame(1);
  loadGame(save);
  expect(LAYER.sites).toEqual(spots);
  expect(gBlock.every((b, c) => b === block[c])).toBe(true);
  expect(stateHash()).toBe(before);
  runSim(1);
  expect(stateHash()).toBe(after);
});
function occupy() {
  start();
  zClear();
  zIndex();
  const sites = LAYER.doc?.sites;
  if (!sites) throw Error('No objectives');
  const guards = new Map<number, (typeof SOL)[number]>();
  for (const [i, d] of sites.entries()) {
    if (!d.appearance || !(d.appearance in OUTPOSTS)) continue;
    const { x, z } = LAYER.sites[i];
    guards.set(i, uSpawn('ranger', x + 5, z));
  }
  for (let j = 0; j <= (MAP_SITE.takeT + 1) * 20; j++) {
    G.step++;
    siteStep(0.05);
  }
  for (const k of guards.keys()) expect(G.scn.own[k], sites[k].appearance).toBe(1);
  return { guards, sites };
}
test('held mines pay materials, a held camp unlocks all three hires and losing it closes recruitment', () => {
  const { guards, sites } = occupy();
  expect(G.mats.scrap).toBe(2);
  expect(JEWELS.reduce((n, row) => n + G.mats[row[0]], 0)).toBe(1);
  wallet(HUMAN).gold = wallet(HUMAN).wood = 5000;
  G.popCap[HUMAN] = 99;
  const b = placeBuilding('barracks', ...freeNearFp('barracks', CAMP.x + 6, CAMP.z), true);
  expect(trainingList(b)).toEqual(expect.arrayContaining([...HIRES]));
  for (const unit of HIRES) {
    expect(command({ t: 'train', id: b.id, unit })).toBe('');
    trainStep(25);
    expect(SOL.some((s) => s.alive && s.def.key === unit)).toBe(true);
  }
  const k = sites.findIndex((s) => s.appearance === 'mercenary-hall');
  const s = guards.get(k);
  if (!s) throw Error('Missing guard');
  s.x += 12;
  raidSite(k);
  for (const unit of HIRES) expect(command({ t: 'train', id: b.id, unit })).not.toBe('');
});
test('walking past an owned gate does not transfer a unit, moving onto it does exactly once', () => {
  const { guards, sites } = occupy();
  const [a, b] = [...guards.keys()].filter((i) => sites[i].appearance === 'gate');
  const s = guards.get(a);
  if (!s) throw Error('Missing guard');
  const from = LAYER.sites[a];
  const dest = LAYER.sites[b];
  const distance = () => Math.hypot(s.x - dest.x, s.z - dest.z);
  runSim(1);
  expect(distance()).toBeGreaterThan(80);
  uOrder([s], 'move', from.x, from.z);
  runSim(3);
  expect(distance()).toBeLessThan(MAP_SITE.r);
  expect(gBlock[cellIdx(s.x, s.z)]).toBe(CELL.free);
});
