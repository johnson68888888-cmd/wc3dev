// Full-size fronts and custom maps share the same landmarks, encounters and playable contracts.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { foundBaseCheck, reqMissing } from '../buildings/tech.ts';
import { keyedTrains, trainingList, trainStep } from '../buildings/train.ts';
import { BDEF } from '../data/buildings.ts';
import { COURT_TROOPS } from '../data/court-hires.ts';
import { JEWELS } from '../data/forge.ts';
import { DWARVES, HIRES, OUTPOSTS, WARDENS, WILDLIFE } from '../data/frontier.ts';
import { FRONTS } from '../data/fronts.ts';
import { HALL_POSTS } from '../data/hall-posts.ts';
import { DEFAULT_MAP, MAX_MAP_EDGE } from '../data/map.ts';
import { MAP_SITE, RIM } from '../data/map-layer.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { SKY_TROOPS } from '../data/sky-hires.ts';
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
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zClear, zIndex, zWake } from '../zombies/zombies.ts';
import { LAYER } from './layer-gen.ts';
import { siteApproach } from './site-approach.ts';
import { raidSite, siteIncome, siteStep } from './sites.ts';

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
  expect(G.stag).not.toBeNull();
  expect(
    G.camps
      .filter((c) => c.wild)
      .map((c) => c.wild)
      .sort(),
  ).toEqual(Object.keys(WILDLIFE).sort());
  expect(G.camps.find((c) => c.wild === 'wolf')?.left).toBe(3);
  for (const [key, { crew }] of Object.entries(HALL_POSTS))
    expect(G.camps.find((c) => c.hall === key)?.left, key).toBe(crew.length);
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
const foundAt = (k: number): [number, number] => [Math.round(LAYER.camps[k].x), Math.round(LAYER.camps[k].z)];
test('a custom capital on top of an encounter relocates the pack instead of removing it', () => {
  newGame(1, 5, { ...DEFAULT_MAP, size: 'vast', spawn: 'pick' });
  const camps = LAYER.doc?.camps ?? [];
  const k = camps.findIndex((c, n) => c.wild && !foundBaseCheck(...foundAt(n)));
  const { wild } = camps[k];
  expect(command({ t: 'foundBase', x: foundAt(k)[0], z: foundAt(k)[1] })).toBe('');
  expect(G.camps[G.scn.camp[k]]?.wild).toBe(wild);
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
  for (const c of G.camps) if (c.hall) c.left = 0; // a hall is taken once its guards are down
  const sites = LAYER.doc?.sites;
  if (!sites) throw Error('No objectives');
  const guards = new Map<number, (typeof SOL)[number]>();
  for (const [i, d] of sites.entries()) {
    // nobody takes the empress's palace, and the vault is opened, not held
    if (!d.appearance || !(d.appearance in OUTPOSTS) || ['seat', 'cache'].includes(d.kind)) continue;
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
test('held mines pay materials and each lodge independently unlocks its own hires', () => {
  const { guards, sites } = occupy();
  expect(G.mats.scrap).toBe(2);
  expect(JEWELS.reduce((n, row) => n + G.mats[row[0]], 0)).toBe(1);
  wallet(HUMAN).gold = wallet(HUMAN).wood = 5000;
  G.popCap[HUMAN] = 99;
  expect(reqMissing(HUMAN, BDEF.mercenaryCamp)).toBe('');
  const regular = placeBuilding('barracks', ...freeNearFp('barracks', CAMP.x - 6, CAMP.z), true);
  expect(trainingList(regular)).toEqual(BDEF.barracks.trains);
  expect(command({ t: 'train', id: regular.id, unit: HIRES[0] })).toBe('cantTrain');
  const b = placeBuilding('mercenaryCamp', ...freeNearFp('mercenaryCamp', CAMP.x + 6, CAMP.z), true);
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
  for (const unit of DWARVES) expect(command({ t: 'train', id: b.id, unit })).not.toBe('');
  expect(trainingList(b)).toEqual(expect.arrayContaining([...WARDENS]));
  expect(keyedTrains(b).slice(DWARVES.length, DWARVES.length + WARDENS.length)).toEqual(WARDENS);
  const lodge = sites.findIndex((s) => s.appearance === 'warden-lodge');
  const guard = guards.get(lodge);
  if (!guard) throw Error('Missing lodge guard');
  expect(command({ t: 'train', id: b.id, unit: WARDENS[0] })).toBe('');
  guard.x += 12;
  raidSite(lodge);
  expect(trainingList(b)).toEqual([...COURT_TROOPS, ...SKY_TROOPS]);
  for (const [hall, left] of [
    ['court-temple', SKY_TROOPS],
    ['sky-hive', []],
  ] as const) {
    const at = sites.findIndex((s) => s.appearance === hall);
    const keeper = guards.get(at);
    if (!keeper) throw Error(`Missing guard of ${hall}`);
    keeper.x += 12;
    raidSite(at);
    expect(trainingList(b)).toEqual(left);
  }
  expect(reqMissing(HUMAN, BDEF.mercenaryCamp)).toBe('');
  expect(b.queue).toEqual([WARDENS[0]]);
  trainStep(25);
  expect(b.queue).toEqual([]);
  for (const unit of HIRES) expect(command({ t: 'train', id: b.id, unit })).not.toBe('');
});
test('the trader and workshop only pay while occupied and the yak blocks its own patch', () => {
  const { guards, sites } = occupy();
  const depot = sites.findIndex((s) => s.appearance === 'forest-depot');
  const yard = LAYER.sites[depot];
  expect(gBlock[cellIdx(yard.x - 5, yard.z + 2)]).toBe(CELL.site);
  const income = siteIncome();
  for (const k of [depot, sites.findIndex((s) => s.appearance === 'resin-works')]) {
    const guard = guards.get(k);
    if (!guard) throw Error('No guard');
    guard.x += 12;
    raidSite(k);
    expect(G.scn.own[k]).toBe(0);
  }
  expect(siteIncome()).toEqual({ gold: income.gold - MAP_SITE.mine.gold, wood: income.wood - MAP_SITE.lumber.wood });
});
test('the woodland packs wake, engage and can be cleared', () => {
  start();
  for (const wild of ['tomb-oak', 'web-spider', 'iron-stag-beetle', 'tusk-boar'] as const) {
    const k = G.camps.findIndex((c) => c.wild === wild);
    const camp = G.camps[k];
    const d = WILDLIFE[wild];
    expect(camp.left).toBe(d.count);
    const i = Z.camp.subarray(0, Z.n).indexOf(k + 1);
    expect(Z.rank[i]).toBe(d.rank);
    const s = uSpawn('woodland-pikeman', Z.x[i], Z.z[i] + 1.4);
    zWake(i);
    runSim(3);
    expect(s.hp, wild).toBeLessThan(s.def.hp);
    expect(Z.hp[i], wild).toBeLessThan(d.hp);
    for (let j = Z.n - 1; j >= 0; j--) if (Z.camp[j] === k + 1) zDamage(j, 100000, 'chaos');
    expect(camp.left).toBe(0);
  }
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
