// Run statistics: the counters follow the events the sim emits, survive a save and feed the end-screen grade.
import { expect, test } from 'vitest';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { BOON_VAL } from '../data/boons.ts';
import { BDEF } from '../data/buildings.ts';
import { GRADES, WAVES } from '../data/game.ts';
import { QUALITY } from '../data/quality.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, findSpot, freeNear, freshGame, runSim } from '../dev/test-fixtures.ts';
import { lootRoll } from '../gear/loot.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { boonStep } from './boons.ts';
import { gradeOf, IN, IN_COUNT, RS, RUN, runScore, SRC, setSrc } from './run-stats.ts';
import { BOON_POPS } from './tech-bonuses.ts';

test('a decree blast after a hero skill does not count as hero damage', () => {
  freshGame();
  const z = dummy(5, 5);
  const hp = Z.hp[z];
  G.boons.corpsePop = 1;
  BOON_POPS.push(Z.x[z], Z.z[z]);
  setSrc(SRC.skill);
  boonStep(0);
  expect(Z.hp[z]).toBeLessThan(hp);
  expect(RUN[RS.dealt]).toBe(0);
});

const SRC_SLOTS: readonly number[] = Object.values(SRC);
const kills = (): number => SRC_SLOTS.reduce((a, s) => a + RUN[s], 0);
const count = (kind: number): number => {
  let k = 0;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === kind) k++;
  return k;
};

test('kills by source add up to the zombieDie events and G.kills', () => {
  freshGame();
  command({ t: 'build', key: 'tower', x: 9, z: 0 });
  placeBuilding('tower', 9, 0, true);
  for (let k = 0; k < 6; k++) zSpawn(ZTYPE.walker, ...freeNear(9 + k * 0.5, 12), true);
  let dies = 0;
  runSim(15, undefined, () => {
    dies += count(E.zombieDie);
  });
  expect(dies).toBeGreaterThan(0);
  expect([kills(), G.kills]).toEqual([dies, dies]);
  expect(RUN[SRC.tower]).toBeGreaterThan(0);
});

test('a hit chain tagged hero counts hero damage and hero kills', () => {
  freshGame();
  const i = zSpawn(ZTYPE.walker, ...freeNear(20, 20), true);
  setSrc(SRC.hero);
  zDamage(i, 1e6, 'chaos');
  expect(Z.hp[i]).toBeLessThanOrEqual(0);
  expect(RUN[RS.dealt]).toBeGreaterThan(0);
  setSrc(SRC.other);
});

test('buildings built and lost follow placed / bldDestroyed; walls are no leak', () => {
  freshGame();
  const [x, z] = findSpot('tower');
  const gold = wallet(HUMAN).gold;
  const wood = wallet(HUMAN).wood;
  EV.clear();
  expect(command({ t: 'build', key: 'tower', x, z })).toBe('');
  const b = BLD[BLD.length - 1];
  expect(count(E.placed)).toBe(1);
  expect(RUN[RS.built]).toBe(1);
  expect([RUN[RS.goldOut], RUN[RS.woodOut]]).toEqual([gold - wallet(HUMAN).gold, wood - wallet(HUMAN).wood]);
  expect(RUN[RS.goldOut]).toBe(BDEF.tower.gold);
  G.wave = 2;
  bDestroy(b);
  const wall = placeBuilding('wall', ...findSpot('wall'), true);
  bDestroy(wall);
  bDestroy(placeBuilding('wall', ...findSpot('wall'), true), true);
  expect(count(E.bldDestroyed)).toBe(2);
  expect(RUN[RS.lost]).toBe(2);
  expect(RUN[RS.leak + 2]).toBe(1);
});

test('items found are counted per quality, once per drop event', () => {
  freshGame();
  EV.clear();
  for (let k = 0; k < 40; k++) lootRoll('elite', 5, 5);
  lootRoll('king', 5, 5);
  const found = QUALITY.reduce((a, _q, i) => a + RUN[RS.item + i], 0);
  expect(found).toBe(count(E.itemDrop));
  expect(found).toBe(43);
});

test('RUN round-trips through a save, is hashed, and a new game clears it', () => {
  freshGame();
  RUN[SRC.soldier] = 3;
  RUN[RS.peakPop] = 12;
  const h = stateHash();
  const s = saveGame();
  expect(s.run[SRC.soldier]).toBe(3);
  RUN[RS.dealt] = 99;
  expect(stateHash()).not.toBe(h);
  loadGame(structuredClone(s));
  expect([RUN[SRC.soldier], RUN[RS.peakPop], RUN[RS.dealt]]).toEqual([3, 12, 0]);
  expect(stateHash()).toBe(h);
  freshGame();
  expect(RUN.every((v) => v === 0)).toBe(true);
});

test('peak population is sampled while the sim runs', () => {
  freshGame();
  runSim(2);
  expect(RUN[RS.peakPop]).toBeGreaterThan(0);
});

test('score follows the rules and the grade follows the thresholds table', () => {
  freshGame();
  G.wave = WAVES;
  expect(runScore(true)).toBe(100);
  expect(runScore(false)).toBe(60);
  RUN[RS.leak + 1] = 2;
  expect(runScore(true)).toBe(94);
  for (const { grade, min } of GRADES) {
    expect(gradeOf(min)).toBe(grade);
    expect(gradeOf(min + 0.4)).toBe(grade);
  }
  expect(gradeOf(100)).toBe(GRADES[0].grade);
  expect(gradeOf(0)).toBe(GRADES[GRADES.length - 1].grade);
});

test('income by source sums to goldIn / woodIn over a real sim with eco ticks, demolish refund and cancel', () => {
  freshGame();
  const [x, z] = findSpot('house');
  placeBuilding('house', x, z, true);
  const b = BLD.find((u) => u.alive && u.def.key === 'house');
  runSim(30);
  if (b) command({ t: 'demolish', id: b.id });
  runSim(5);
  const by = (at: number): number => RUN.subarray(at, at + IN_COUNT).reduce((t, v) => t + v, 0);
  expect(RUN[RS.goldIn]).toBeGreaterThan(0);
  expect([by(RS.goldBy), by(RS.woodBy)]).toEqual([RUN[RS.goldIn], RUN[RS.woodIn]]);
  expect(RUN[RS.goldBy + IN.eco]).toBeGreaterThan(0);
  expect(RUN[RS.goldBy + IN.refund] + RUN[RS.woodBy + IN.refund]).toBeGreaterThan(0);
  G.boonOffer = ['xpRush'];
  expect(command({ t: 'boon', index: 0 })).toBe('');
  runSim(1);
  expect([RUN[RS.goldBy + IN.boon], RUN[RS.woodBy + IN.boon]]).toEqual([BOON_VAL.xpRush.gold, BOON_VAL.xpRush.wood]);
  expect([by(RS.goldBy), by(RS.woodBy)]).toEqual([RUN[RS.goldIn], RUN[RS.woodIn]]);
});
