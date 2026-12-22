// Run the real wave, death, payment and spawn paths with a controlled combat clock.

import { expect, test } from 'vitest';
import { HORDE_F as H } from '../ai/horde-state.ts';
import { BLD, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { ENDLESS, HELL, SCORE } from '../data/game.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES, normalizeRules } from '../data/rules.ts';
import { ZRANK } from '../data/zombies.ts';
import { runLost, runScore } from '../meta/run-stats.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { outcomeStep } from '../sim/outcome.ts';
import { nightStep } from '../weather/night.ts';
import { computeFlow } from '../world/flow.ts';
import { spawnFromQueue, waveClock } from '../zombies/waves.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { livingFather } from './hell.ts';
import { revivalStep } from './revival.ts';

const rules = normalizeRules({ ...DEFAULT_RULES, endless: true, horde: 'off' });
function start() {
  newGame(HELL.v, 4, DEFAULT_MAP, rules);
  computeFlow();
  const base = BLD.find((b) => b.def.lair);
  if (!base) throw Error('missing main hive');
  return base;
}
function wave(k: number) {
  G.wave = k - 1;
  G.nextWave = G.time;
  waveClock();
  nightStep();
  expect(G.wave).toBe(k);
  expect(G.finalSpawned).toBe(false);
  expect(G.dawnAt).toBeGreaterThan(G.time);
}
function tick(n: number) {
  for (let i = 0; i < n; i++) {
    G.time++;
    revivalStep();
  }
}
test.each([0, 1, 9, 12, 13, 256])('endless breaks the hive and wins immediately in wave %i', (k) => {
  const b = start();
  if (k) wave(k);
  const queued = G.spawnQ.length;
  bDestroy(b);
  expect([G.over, G.won, G.wave, G.spawnQ.length, G.siege.ruin]).toEqual([true, true, k, queued, undefined]);
});
test('endless ignores lower difficulty, keeps actual labels after wave 255', () => {
  newGame(1, 4, DEFAULT_MAP, rules);
  expect(G.rules.endless).toBeUndefined();
  start();
  wave(256);
  G.time += 5;
  spawnFromQueue();
  expect(Z.wave.subarray(0, Z.n)).toContain(256);
});
function fellPair() {
  const b = start();
  wave(9);
  G.spawnQ = [];
  G.time += 10;
  spawnFromQueue();
  const king = zRowOf(G.bossId, -1);
  expect(king).toBeGreaterThanOrEqual(0);
  zDamage(king, Z.mhp[king] * 10, 'normal');
  wave(12);
  G.spawnQ = G.spawnQ.filter((q) => q.elite === ZRANK.father);
  G.time = G.spawnQ[0].t;
  spawnFromQueue();
  const father = livingFather();
  expect(father).toBeGreaterThanOrEqual(0);
  wave(13);
  tick(2);
  expect(G.siege.trial?.active).toBeUndefined();
  zDamage(father, Z.mhp[father] * 10, 'normal');
  outcomeStep();
  expect(G.over).toBe(false);
  expect(G.siege.trial?.kills).toEqual({ king: 1, father: 1 });
  return b.id;
}
test('a single ritual pauses on altar loss, resumes from a save and pays separately for both bosses', () => {
  const id = fellPair();
  const altar = placeBuilding('T03', 13, 15, true, H);
  Object.assign(wallet(H), { essence: 600, soul: 159, bone: 200 });
  tick(2);
  expect(wallet(H).essence).toBe(360);
  const remaining = G.siege.trial?.active?.remaining;
  bDestroy(altar);
  tick(10);
  expect(G.siege.trial?.active).toMatchObject({ remaining, paused: true });
  const save = saveGame();
  const hash = stateHash();
  loadGame(save);
  expect(stateHash()).toBe(hash);
  placeBuilding('T03', 13, 15, true, H);
  tick(ENDLESS.king.seconds + 2);
  expect(G.bossDead).toBe(false);
  expect(G.siege.trial?.active).toBeUndefined();
  const king = zRowOf(G.bossId, -1);
  expect(king).toBeGreaterThanOrEqual(0);
  zDamage(king, Z.mhp[king] * 10, 'normal');
  expect(G.siege.trial?.waiting.at(-1)?.wave).toBe(15);
  wallet(H).soul++;
  tick(ENDLESS.father.seconds + 2);
  expect(livingFather()).toBeGreaterThanOrEqual(0);
  expect(wallet(H)).toMatchObject({ essence: 0, bone: 0, soul: 0 });
  expect(G.over).toBe(false);
  bDestroy(BLD[id]);
  expect(G.won).toBe(true);
});

test('losses after the fixed campaign and the last statistics slot count toward the score', () => {
  start();
  wave(13);
  const before = runScore(false);
  runLost(false);
  wave(256);
  runLost(false);
  expect(runScore(false)).toBe(before - 2 * SCORE.leak);
});
