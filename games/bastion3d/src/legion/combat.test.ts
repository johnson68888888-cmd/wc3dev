// Production campaign waves, saved casts and hit timing.
import { expect, test } from 'vitest';
import { DIFFICULTIES, HELL } from '../data/game.ts';
import { HOST } from '../data/legion.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { uSpawn } from '../units/units.ts';
import { nearestSoldier } from '../zombies/guard.ts';
import { hellBreach, spawnFromQueue, waveClock } from '../zombies/waves.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { hostStart, hostStep } from './combat.ts';
import { enlist } from './wave.ts';

function advance() {
  G.nextWave = G.time;
  waveClock();
}

test.each(DIFFICULTIES)('the $name wave clock cannot produce unpaid legion units', ({ v }) => {
  newGame(v, 3);
  for (let k = 0; k < G.rules.waves; k++) advance();
  spawnFromQueue();
  // the elders of the camps and the night waves are nobody's recruits
  const slots = Array.from(Z.host.slice(0, Z.n)).filter(Boolean);
  expect(slots.filter((h) => HOST[h - 1].site)).toEqual([]);
  expect(G.spawnQ.some((q) => 'host' in q)).toBe(false);
});
test('Hell breach never awards a legion', { timeout: 10000 }, () => {
  newGame(HELL.v, 3);
  for (let k = 0; k < 6; k++) advance();
  hellBreach(0);
  const n = G.spawnQ.length;
  hellBreach(0);
  expect(G.spawnQ).toHaveLength(n);
  expect(G.spawnQ.some((q) => 'host' in q)).toBe(false);
});
test('a stationary spider can fire from range, with a saved windup and one impact', () => {
  freshGame(true);
  const i = zSpawn(ZTYPE.walker, 0, 0, true, 6);
  enlist(i, 2);
  const target = uSpawn('guardsman', 0, 11);
  const id = Z.id[i];
  G.cohorts[id].ready.fill(G.time + 30);
  hostStart(i, target, null);
  expect(G.cohorts[id].move).toBe(-1);
  target.z = 9;
  solIndex();
  expect(nearestSoldier(i)).toBe(target.slot);
  const hp = target.hp;
  hostStart(i, target, null);
  expect(G.cohorts[id].move).toBe(0);
  hostStep(i, 1, false);
  expect(target.hp).toBe(hp);
  const save = saveGame();
  const h = stateHash();
  hostStep(i, 0.4, false);
  expect(target.hp).toBeLessThan(hp);
  const after = stateHash();
  loadGame(save);
  expect(stateHash()).toBe(h);
  hostStep(i, 0.4, false);
  expect(stateHash()).toBe(after);
  expect(Z.z[i]).toBe(0);
});
