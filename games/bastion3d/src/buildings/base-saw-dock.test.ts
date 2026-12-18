// Player-chosen base founding (highland plateaus), upgradable sawmills (Lv1–3), coastal docks (Lv1–3) & sea size.

import { expect, test } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { UPG } from '../data/upgrades.ts';
import { ZTYPE } from '../data/zombies.ts';
import { completeStudy, freeNear, freeNearFp, freshGame, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN, TERR_RING } from '../sim/faction.ts';
import { ecoRecalc, newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { reasonKey } from '../sim/reason.ts';
import { SOL } from '../units/units.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { CAMP, CELL, cellX, cellZ, gBlock, gLevel, N, NN, terrData } from '../world/grid.ts';
import { fogOn } from '../world/vision.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { BLD, placeBuilding } from './buildings.ts';
import { sawStats } from './sawmill.ts';
import { upgradeInfo } from './upgrade.ts';

test('sawmill upgrades to level 2 and 3, expanding reach, tree cap and wood income on completion', () => {
  freshGame();
  const gx = Math.cos(0.6) * 25 * 0.68;
  const gz = Math.sin(0.6) * 25 * 0.68;
  const saw = placeBuilding('saw', ...freeNearFp('saw', gx, gz), true);
  const t1 = saw.trees.length;
  const r1 = saw.woodRate;
  expect(sawStats(saw).reach).toBe(9);
  expect(upgradeInfo(saw)?.tip).toContain('采集半径 13 米');

  wallet(HUMAN).gold = 1000;
  wallet(HUMAN).wood = 1000;
  expect(command({ t: 'upgrade', id: saw.id })).toBe('');
  completeStudy('saw');
  expect(saw.lv).toBe(2);
  expect(saw.st.model).toBe('saw2');
  expect(sawStats(saw).reach).toBe(13);
  expect(saw.trees.length).toBeGreaterThanOrEqual(t1);
  expect(saw.woodRate).toBeGreaterThan(r1);
  ecoRecalc();
  const inc2 = G.income[HUMAN].wood;

  expect(command({ t: 'upgrade', id: saw.id })).toBe('');
  completeStudy('saw');
  expect(saw.lv).toBe(3);
  expect(saw.st.model).toBe('saw3');
  expect(sawStats(saw).reach).toBe(17);
  expect(saw.woodRate).toBeGreaterThanOrEqual(inc2 - (BDEF.cc.iw ?? 0));
  expect(upgradeInfo(saw)).toBeNull();
});

test('coastal dock requires nearby water, scales economy across Lv1–3 and fires siege cannon at Lv3', () => {
  const seaMap: MapSpec = { ...DEFAULT_MAP, seed: 21, size: 'small', water: 'sea', relief: 'flat' };
  newGame(1, 5, seaMap);
  wallet(HUMAN).gold = 3000;
  wallet(HUMAN).wood = 3000;
  terrData.fill(TERR_RING); // allow building anywhere to test shore validation cleanly

  // inland spot far from sea must fail with needWater
  const [inX, inZ] = freeNearFp('dock', CAMP.x, CAMP.z);
  expect(reasonKey(command({ t: 'build', key: 'dock', x: inX, z: inZ }))).toBe('needWater');

  // find a valid flat land spot next to sea water
  expect(placeDock()).toBe(true);
  const dock = BLD.find((b) => b.alive && b.def.key === 'dock');
  expect(dock).toBeDefined();
  if (!dock) return;
  dock.done = true;
  dock.prog = 1;
  dock.hp = dock.mhp;
  ecoRecalc();
  const g1 = G.income[HUMAN].gold;
  const p1 = G.popCap[HUMAN];

  expect(command({ t: 'upgrade', id: dock.id })).toBe('');
  completeStudy('dock');
  ecoRecalc();
  expect(dock.lv).toBe(2);
  expect(dock.st.model).toBe('dock2');
  expect(G.income[HUMAN].gold).toBeGreaterThan(g1);
  expect(G.popCap[HUMAN]).toBeGreaterThan(p1);

  expect(command({ t: 'upgrade', id: dock.id })).toBe('');
  completeStudy('dock');
  ecoRecalc();
  expect(dock.lv).toBe(3);
  expect(dock.st.model).toBe('dock3');
  const l3 = UPG.dock?.[1];
  expect(dock.st.range).toBe(l3?.range);

  // Lv3 coastal cannon fires and kills zombies
  Z.n = 0;
  const [zx, zz] = freeNear(dock.x + 8, dock.z);
  zSpawn(ZTYPE.walker, zx, zz, true);
  const k0 = G.kills;
  runSim(3);
  expect(G.kills).toBeGreaterThan(k0);
});

test('shrunk sea margin leaves over 82% of the map as playable land', () => {
  const seaMap: MapSpec = { ...DEFAULT_MAP, seed: 33, size: 'medium', water: 'sea' };
  newGame(1, 2, seaMap);
  let water = 0;
  for (let c = 0; c < NN; c++) if (gBlock[c] === CELL.water) water++;
  expect(water).toBeGreaterThan(0);
  expect(water / NN).toBeLessThan(0.18);
});

test('spawn pick starts revealed with waves frozen, founds base on highland plateau, and round-trips save', () => {
  const pickMap: MapSpec = { ...DEFAULT_MAP, seed: 42, size: 'medium', spawn: 'pick', relief: 'highland', fog: 'on' };
  newGame(1, 9, pickMap);

  expect(G.founded).toBe(false);
  expect(BLD.length).toBe(0);
  expect(SOL.length).toBe(0);
  expect(fogOn()).toBe(false);

  const wave0 = G.nextWave;
  runSim(2);
  expect(G.nextWave).toBe(wave0);
  expect(G.wave).toBe(0);
  expect(reasonKey(command({ t: 'callWave' }))).toBe('needBase');
  expect(reasonKey(command({ t: 'build', key: 'house', x: 0, z: 0 }))).toBe('needBase');

  const [bx, bz] = findRecommendedBase();
  const bc = Math.floor(bz + N / 2) * N + Math.floor(bx + N / 2);
  expect(gLevel[bc]).toBeGreaterThanOrEqual(1); // recommends a highland plateau on highland maps

  expect(command({ t: 'foundBase', x: bx, z: bz })).toBe('');
  expect(G.founded).toBe(true);
  expect(fogOn()).toBe(true);
  expect(BLD.some((b) => b.alive && b.def.key === 'cc')).toBe(true);
  expect(SOL.length).toBe(G.rules.startRangers);
  expect(G.camps.length).toBeGreaterThan(0);
  expect(Z.n).toBeGreaterThan(0);
  expect(CAMP.x).toBe(G.campX);
  expect(CAMP.z).toBe(G.campZ);

  // save & reload restores exact custom base coordinates and stateHash
  runSim(1);
  const saved = saveGame();
  const h = stateHash();
  const [cx, cz] = [CAMP.x, CAMP.z];
  newGame(1, 1, DEFAULT_MAP);
  loadGame(saved);
  expect([CAMP.x, CAMP.z, G.founded]).toEqual([cx, cz, true]);
  expect(stateHash()).toBe(h);
});
function placeDock(): boolean {
  for (let c = 0; c < NN; c++)
    if (gBlock[c] === CELL.free && command({ t: 'build', key: 'dock', x: cellX(c), z: cellZ(c) }) === '') return true;
  return false;
}
