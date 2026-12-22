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
import { Z, zClear, zSpawn } from '../zombies/zombies.ts';
import { hostStart, hostStep } from './combat.ts';
import { enlist } from './wave.ts';

function advance() {
  G.nextWave = G.time;
  waveClock();
}

test.each(DIFFICULTIES)('the $name campaign queues and spawns every new role once', ({ v }) => {
  newGame(v, 3);
  const slots: number[] = [];
  for (let wave = 1; wave <= G.rules.waves; wave++) {
    advance();
    const actors = G.spawnQ.filter((q) => q.host);
    if (wave < 3) expect(actors).toHaveLength(0);
    G.spawnQ = actors;
    for (const q of actors) q.t = G.time;
    spawnFromQueue();
    for (let i = 0; i < Z.n; i++)
      if (Z.host[i]) {
        slots.push(Z.host[i]);
        expect(G.cohorts[Z.id[i]].move).toBe(-1);
      }
    zClear();
  }
  expect(slots.sort((a, b) => a - b)).toEqual(HOST.map((_, i) => i + 1));
});
test('the breached hive accelerates the remaining vanguard only once', () => {
  newGame(HELL.v, 3);
  for (let k = 0; k < 6; k++) advance();
  hellBreach(0);
  hellBreach(0);
  expect(G.spawnQ.flatMap((q) => (q.host ? [q.host] : [])).sort((a, b) => a - b)).toEqual(HOST.map((_, i) => i + 1));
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
