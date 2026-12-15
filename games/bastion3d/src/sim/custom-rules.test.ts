// Custom ARK-style rules, expanded territory, off-centre spawns, forest density, rubble policies & save/replay.
import { expect, test } from 'vitest';
import { BLD, bDestroy, footprint, placeBuilding } from '../buildings/buildings.ts';
import { rubbleStep } from '../buildings/rubble.ts';
import { sawPreviewWood } from '../buildings/sawmill.ts';
import { placeCheck } from '../buildings/tech.ts';
import { BDEF } from '../data/buildings.ts';
import { FIRE } from '../data/fire.ts';
import { DEFAULT_MAP, FOREST, MAP_SIZES, type MapSpec } from '../data/map.ts';
import {
  customRuleCount,
  DEFAULT_RULES,
  estMatchMinutes,
  isDefaultRules,
  normalizeRules,
  RULE_PRESETS,
} from '../data/rules.ts';
import { ZTYPE } from '../data/zombies.ts';
import { bBurning, buildingFireStep } from '../fire/building-fire.ts';
import { fireStep, lightGround } from '../fire/fire-spread.ts';
import { heroSpawned } from '../heroes/hero.ts';
import { createReplayPlayer, replayFile } from '../save/replay-play.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { CAMP, CELL, cellIdx, gBlock, gFire, HALF, N, terrData, trees } from '../world/grid.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { command } from './commands.ts';
import { EV } from './events.ts';
import { HUMAN } from './faction.ts';
import { newGame, sawDeplete } from './game.ts';
import { G, heroXp, wallet } from './game-state.ts';
import { SIM_HZ, simStep } from './sim.ts';

const stepFor = (sec: number): void => {
  for (let i = 0; i < Math.round(sec * SIM_HZ); i++) simStep(1 / SIM_HZ);
  EV.clear();
};

test('rules normalization and presets stay valid', () => {
  expect(isDefaultRules(DEFAULT_RULES)).toBe(true);
  expect(normalizeRules({ waves: 999, rubble: 'bogus', startGold: 1000 })).toEqual({
    ...DEFAULT_RULES,
    startGold: 1000,
  });
  for (const p of RULE_PRESETS) {
    expect(normalizeRules(p.rules)).toEqual(p.rules);
    expect(estMatchMinutes(p.rules)).toBeGreaterThan(5);
  }
});

test('off-centre random and edge spawns place CC away from origin with clear camp and reachable wave sides', () => {
  for (const spawn of ['random', 'edge'] as const) {
    const map: MapSpec = { ...DEFAULT_MAP, seed: 37, size: 'medium', spawn, water: 'sea', relief: 'highland' };
    newGame(1, 2, map);
    expect(Math.hypot(CAMP.x, CAMP.z)).toBeGreaterThan(10);
    const cc = BLD.find((b) => b.def.key === 'cc');
    expect(cc).toBeDefined();
    expect(Math.abs((cc?.x ?? 0) - CAMP.x)).toBeLessThanOrEqual(1);
    expect(Math.abs((cc?.z ?? 0) - CAMP.z)).toBeLessThanOrEqual(1);
    expect(trees.some((t) => Math.hypot(t.x - CAMP.x, t.z - CAMP.z) < FOREST.clearR - 1)).toBe(false);
    command({ t: 'callWave' });
    stepFor(0.2);
    for (const side of G.sideCells) expect(side.length).toBeGreaterThan(0);
  }
});

test('forest density scales tree counts monotonically across sparse < normal < dense < lush', () => {
  const counts = (['sparse', 'normal', 'dense', 'lush'] as const).map((t) => {
    newGame(1, 1, { ...DEFAULT_MAP, seed: 19, size: 'small', trees: t });
    return trees.length;
  });
  expect(counts[0]).toBeLessThan(counts[1]);
  expect(counts[1]).toBeLessThan(counts[2]);
  expect(counts[2]).toBeLessThan(counts[3]);
});

test('territory multiplier scales coverage and terrMul=0 allows full-map building', () => {
  const countTerr = (terrMul: number): number => {
    newGame(1, 1, { ...DEFAULT_MAP, size: 'small' }, { ...DEFAULT_RULES, terrMul });
    let n = 0;
    for (let i = 0; i < terrData.length; i++) if (terrData[i]) n++;
    return n;
  };
  expect(BDEF.cc.terr).toBeGreaterThanOrEqual(22);
  expect(BDEF.brazier.terr).toBeGreaterThan(0);
  const t1 = countTerr(1);
  const t2 = countTerr(2);
  const tFull = countTerr(0);
  expect(t2).toBeGreaterThan(t1 * 2);
  expect(tFull).toBe(MAP_SIZES.small * MAP_SIZES.small);
});

test('rubble policy controls whether collapsed buildings allow instant rebuild, short delay or stay blocked', () => {
  const runRubble = (
    rubble: 'off' | 'short' | 'permanent',
  ): { afterDestroy: string; after20s: string; after999s: string } => {
    newGame(1, 1, { ...DEFAULT_MAP, size: 'small' }, { ...DEFAULT_RULES, rubble });
    const h = placeBuilding('house', 8, 0, true);
    bDestroy(h, false);
    const fp = footprint(BDEF.house, h.x, h.z);
    const afterDestroy = placeCheck(HUMAN, BDEF.house, fp, true);
    rubbleStep(BLD, 20);
    const after20s = placeCheck(HUMAN, BDEF.house, fp, true);
    rubbleStep(BLD, 999);
    const after999s = placeCheck(HUMAN, BDEF.house, fp, true);
    return { afterDestroy, after20s, after999s };
  };
  expect(runRubble('off')).toEqual({ afterDestroy: '', after20s: '', after999s: '' });
  expect(runRubble('short')).toEqual({ afterDestroy: 'rubble', after20s: '', after999s: '' });
  expect(runRubble('permanent')).toEqual({ afterDestroy: 'rubble', after20s: 'rubble', after999s: 'rubble' });
});

test('custom resources, infinite trees, build speed, wave count and zombie HP apply cleanly', () => {
  const rules = {
    ...DEFAULT_RULES,
    waves: 5,
    firstWave: 240,
    waveGap: 90,
    woodPerTree: 0,
    startGold: 1000,
    startWood: 600,
    incomeMul: 2,
    buildSpeed: 2,
    zombieHp: 1.5,
  };
  newGame(1, 1, { ...DEFAULT_MAP, size: 'small' }, rules);
  expect([wallet(HUMAN).gold, wallet(HUMAN).wood, G.nextWave]).toEqual([1000, 600, 240]);
  expect(G.income[HUMAN].gold).toBe(BDEF.cc.ig * 2);
  expect(G.income[HUMAN].wood).toBe(BDEF.cc.iw * 2);
  expect(sawPreviewWood(0, 0)).toBe(-1);

  // Infinite trees: sawmill never fells trees
  const gx = Math.cos(0.6) * 25 * 0.68;
  const gz = Math.sin(0.6) * 25 * 0.68;
  const saw = placeBuilding('saw', gx, gz, true);
  const beforeTrees = saw.trees.length;
  for (let k = 0; k < 40; k++) sawDeplete();
  expect(saw.trees.length).toBe(beforeTrees);

  // 2× build speed finishes house in half the time
  const h = placeBuilding('house', -8, 0, false);
  stepFor(BDEF.house.bt / 2 + 0.2);
  expect(h.done).toBe(true);

  // Zombie HP multiplied by 1.5
  const zi = zSpawn(ZTYPE.walker, 20, 0, true);
  expect(Z.mhp[zi]).toBeGreaterThan(0);
  const hpCustom = Z.mhp[zi];
  newGame(1, 1, { ...DEFAULT_MAP, size: 'small' }, DEFAULT_RULES);
  const ziBase = zSpawn(ZTYPE.walker, 20, 0, true);
  expect(hpCustom).toBeCloseTo(Z.mhp[ziBase] * 1.5, 4);
});

test('startRangers, campMul, heroXpMul, fireSpread and customRuleCount work as configured', () => {
  expect(customRuleCount(DEFAULT_RULES, 'normal')).toBe(0);
  expect(customRuleCount({ ...DEFAULT_RULES, startRangers: 8, fireSpread: 'off' }, 'dense')).toBe(3);

  newGame(1, 1, { ...DEFAULT_MAP, size: 'small' }, { ...DEFAULT_RULES, startRangers: 8, heroXpMul: 2 });
  expect(SOL.filter((s) => s.alive && s.def.key === 'ranger').length).toBe(8);
  const h = uSpawn('hero', CAMP.x, CAMP.z + 4);
  heroSpawned(h);
  const xpBefore = G.hero.xp;
  heroXp(h.x, h.z, 100);
  const gained2x = G.hero.xp - xpBefore;
  newGame(1, 1, { ...DEFAULT_MAP, size: 'small' }, DEFAULT_RULES);
  const h1 = uSpawn('hero', CAMP.x, CAMP.z + 4);
  heroSpawned(h1);
  heroXp(h1.x, h1.z, 100);
  expect(gained2x).toBe(G.hero.xp * 2);

  // campMul scales neutral camp counts monotonically
  newGame(1, 1, { ...DEFAULT_MAP, size: 'medium' }, { ...DEFAULT_RULES, campMul: 0.5 });
  const cLow = G.camps.length;
  newGame(1, 1, { ...DEFAULT_MAP, size: 'medium' }, { ...DEFAULT_RULES, campMul: 2 });
  const cHigh = G.camps.length;
  expect(cHigh).toBeGreaterThan(cLow);

  // fireSpread: 'off' prevents burning ground from spreading into trees or igniting nearby wood houses
  newGame(1, 1, { ...DEFAULT_MAP, size: 'small' }, { ...DEFAULT_RULES, fireSpread: 'off' });
  const house = placeBuilding('house', 8, 0, true);
  const nearTree = trees[0];
  lightGround(house.x, house.z, 3);
  if (nearTree) lightGround(nearTree.x, nearTree.z, 2);
  for (let k = 0; k < 20; k++) {
    G.time += FIRE.tick;
    fireStep(FIRE.tick);
    buildingFireStep(FIRE.tick);
  }
  expect(bBurning(house)).toBe(false);
  if (nearTree) expect(gFire[nearTree.c]).toBe(0);
});

test('huge map + off-centre spawn + custom rules round-trip through save/load and replay identically', () => {
  const map: MapSpec = { ...DEFAULT_MAP, seed: 88, size: 'huge', spawn: 'edge', trees: 'dense' };
  const rules = {
    ...DEFAULT_RULES,
    waves: 12,
    startGold: 500,
    terrMul: 2,
    rubble: 'off' as const,
    buildSpeed: 2,
    fireSpread: 'low' as const,
    startRangers: 6,
    campMul: 1.5,
    heroXpMul: 2,
  };
  newGame(1, 9, map, rules);
  expect(N).toBe(MAP_SIZES.huge);
  expect(gBlock[cellIdx(CAMP.x, CAMP.z)]).toBe(CELL.building);
  expect(HALF).toBe(MAP_SIZES.huge / 2);
  stepFor(2);
  const saved = saveGame();
  const rep = replayFile();
  const hash = stateHash();

  newGame(1, 1, { ...DEFAULT_MAP, size: 'small' }, DEFAULT_RULES);
  loadGame(saved);
  expect(G.rules).toEqual(rules);
  expect(stateHash()).toBe(hash);

  const player = createReplayPlayer(rep, 20);
  while (player.step());
  expect(player.desync()).toBe(false);
  expect(stateHash()).toBe(hash);
});
