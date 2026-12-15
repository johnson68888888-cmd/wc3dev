// Free plans, queue order, manual override, previews, execution and save boundaries.
import { beforeEach, expect, test } from 'vitest';
import { BLD, footprint, placeBuilding } from '../buildings/buildings.ts';
import { placeCentres } from '../buildings/place-logic.ts';
import { DEPUTY } from '../data/ai.ts';
import { BDEF, BUILD_ORDER, type BuildingKey } from '../data/buildings.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { CELL, cellIdx, gBlock, HALF, terrData } from '../world/grid.ts';
import { vVisible } from '../world/vision.ts';
import { playerDeputy } from './control-state.ts';

beforeEach(() => {
  freshGame(true);
  expect(command({ t: 'deputy', on: true, level: 2, keep: 0 })).toBe('');
});
const add = (key: BuildingKey, x = 7.5, z = 7.5) => command({ t: 'blueprint', op: 'add', key, x, z });
const think = () => runSim(DEPUTY.think);

test('all build menu entries can be planned before scouting, without resources, tech or territory', () => {
  wallet(HUMAN).gold = 0;
  wallet(HUMAN).wood = 0;
  vVisible.fill(0);
  terrData.fill(0);
  for (const key of BUILD_ORDER) {
    expect(add(key)).toBe('');
    expect(command({ t: 'blueprint', op: 'remove', x: 7.5, z: 7.5 })).toBe('');
  }
  expect(add('cc')).toBe('notBuilder');
  expect(add('nest')).toBe('notBuilder');
  expect(add('tower', HALF + 2)).toBe('offMap');
  expect(playerDeputy().plans).toEqual([]);
});

test('a free, nonblocking plan remains through save and removal, and yields to a manual build', () => {
  const hash = stateHash();
  const funds = { ...wallet(HUMAN) };
  expect(add('house')).toBe('');
  expect(stateHash()).not.toBe(hash);
  expect(wallet(HUMAN)).toEqual(funds);
  const cells = footprint(BDEF.house, 7.5, 7.5).cells;
  expect(cells.every((c) => gBlock[c] === CELL.free)).toBe(true);
  expect(add('tower', 8, 8)).toBe('occupied');
  const save = saveGame();
  expect(command({ t: 'blueprint', op: 'remove', x: 8.5, z: 8.5 })).toBe('');
  think();
  expect(BLD).toHaveLength(1);
  loadGame(save);
  expect(playerDeputy().plans).toHaveLength(1);
  expect(command({ t: 'build', key: 'wall', x: 6.5, z: 6.5 })).toBe('');
  expect(playerDeputy().plans).toEqual([]);
});

test('the queue waits for territory, tech and both resources, then spends in order', () => {
  G.ecoT = 1e9;
  const def = BDEF.ballista;
  const c = cellIdx(7.5, 7.5);
  const terr = terrData[c];
  expect(add('ballista')).toBe('');
  expect(add('wall', -7.5)).toBe('');
  think();
  expect(BLD).toHaveLength(1);
  placeBuilding('barracks', -8, -8, true);
  terrData[c] = 0;
  think();
  expect(BLD).toHaveLength(2);
  terrData[c] = terr;
  wallet(HUMAN).gold = def.gold - 1;
  think();
  wallet(HUMAN).gold = def.gold;
  wallet(HUMAN).wood = def.wood - 1;
  think();
  expect(BLD).toHaveLength(2);
  wallet(HUMAN).wood = def.wood + BDEF.wall.wood;
  const log = CMD.log.length;
  think();
  expect(BLD.at(-1)?.def.key).toBe('ballista');
  expect(playerDeputy().plans).toHaveLength(1);
  think();
  expect(BLD.at(-1)?.def.key).toBe('wall');
  expect(playerDeputy().plans).toEqual([]);
  expect(CMD.log).toHaveLength(log);
});

test('wall drag queues one plan per cell, off and L1 suspend the queue', () => {
  placeCentres(BDEF.wall, 9.5, 8.5, [HALF + 5, HALF + 8], HALF, (x, z) => expect(add('wall', x, z)).toBe(''));
  expect(playerDeputy().plans).toHaveLength(5);
  command({ t: 'deputy', on: false });
  think();
  command({ t: 'deputy', level: 1, on: true });
  expect(add('house')).toBe('badLevel');
  think();
  expect(BLD).toHaveLength(1);
  command({ t: 'deputy', level: 2 });
  runSim(DEPUTY.think * 8);
  expect(BLD.slice(1).map((b) => b.x)).toEqual([5.5, 6.5, 7.5, 8.5, 9.5]);
});

test('recommended wings wait for review, survive loading and allow deleting a segment before acceptance', () => {
  expect(command({ t: 'blueprint', op: 'recommend' })).toBe('');
  const save = saveGame();
  think();
  expect(BLD).toHaveLength(1);
  loadGame(save);
  const d = playerDeputy();
  expect(d.reviewing).toBe(true);
  expect(d.plans.filter((p) => p.key === 'tower')).toHaveLength(2);
  const end = d.plans.at(-1);
  expect(end?.key).toBe('wall');
  if (!end) throw Error('no wall');
  expect(command({ t: 'blueprint', op: 'remove', x: end.x, z: end.z })).toBe('');
  expect(command({ t: 'blueprint', op: 'accept' })).toBe('');
  const n = d.plans.length;
  runSim((n + 2) * DEPUTY.think);
  expect(d.plans).toEqual([]);
  expect(BLD.length).toBe(n + 1);
  expect(gBlock[cellIdx(end.x, end.z)]).toBe(CELL.free);
});

test('a recommendation cannot stack during review and L4 adopts it even when the deputy was off', () => {
  command({ t: 'deputy', on: false });
  expect(command({ t: 'blueprint', op: 'recommend' })).toBe('');
  const d = playerDeputy();
  const n = d.plans.length;
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < 6; i++) expect(command({ t: 'blueprint', op: 'recommend' })).toBe('planReview');
  expect(d.plans).toHaveLength(n);
  command({ t: 'deputy', level: 3 });
  expect(d.reviewing).toBe(true);
  command({ t: 'deputy', level: 4 });
  expect(d.reviewing).toBe(false);
  expect(command({ t: 'blueprint', op: 'accept' })).toBe('noPlan');
  runSim(DEPUTY.think * 5);
  expect(d.plans.length).toBeLessThan(n);
});

test('L4 preserves a blocked first site and starts an affordable later wall', () => {
  expect(add('ballista')).toBe('');
  expect(add('wall', -7.5)).toBe('');
  command({ t: 'deputy', level: 4 });
  runSim(DEPUTY.think * 2);
  expect(playerDeputy().plans.map((p) => p.key)).toEqual(['ballista']);
  expect(BLD.some((b) => b.def.key === 'wall' && b.x === -7.5)).toBe(true);
});

test('L4 waits during a wave, respects the reserve and resumes with the original tower', () => {
  expect(add('tower', 8, 8)).toBe('');
  command({ t: 'deputy', level: 4 });
  const d = playerDeputy();
  G.dawnAt = G.time + 100;
  runSim(DEPUTY.think * 3);
  expect(d.plans).toHaveLength(1);
  G.dawnAt = 0;
  G.ecoT = 1e9;
  wallet(HUMAN).gold = d.reserve;
  runSim(DEPUTY.think * 3);
  expect(d.plans).toHaveLength(1);
  Object.assign(wallet(HUMAN), { gold: 1000, wood: 1000 });
  runSim(DEPUTY.think * 3);
  expect(d.plans).toHaveLength(0);
});
