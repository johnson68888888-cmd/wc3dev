// A Hell hive breach spends all remaining waves once, including on the opening wave and at crowd capacity.
import { expect, test } from 'vitest';
import { BLD, bDestroy } from '../buildings/buildings.ts';
import { HELL, WAVE_DEF } from '../data/game.ts';
import { ZTYPE } from '../data/zombies.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { eliteCount, hasChampion } from '../weather/night.ts';
import { spawnFromQueue, waveClock, waveSize } from '../zombies/waves.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { MAXZ, Z, ZSTATE, zClear, zRemove, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { livingFather, queuedFather } from './hell.ts';

function hive() {
  const b = BLD.find((o) => o.def.lair);
  if (!b) throw Error('no hive');
  return b;
}
function start(k: number) {
  G.wave = k - 1;
  G.nextWave = G.time;
  waveClock();
  spawnFromQueue();
}
function checkPair() {
  const king = zRowOf(G.bossId, -1);
  const father = livingFather();
  for (const i of [king, father]) {
    expect(i).toBeGreaterThanOrEqual(0);
    expect(Math.abs(Z.x[i] - hive().x)).toBeLessThan(3);
    expect(Math.abs(Z.z[i] - hive().z)).toBeLessThan(3);
  }
  expect(Z.x[king]).not.toBe(Z.x[father]);
  expect(queuedFather()).toBeUndefined();
  expect(G.bossSpawnT).toBe(0);
}

test.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])(
  'wave %i joins all later waves immediately, with no loss or duplication',
  (k) => {
    newGame(HELL.v, 3);
    zClear();
    start(k);
    const active = Z.n;
    const remaining = G.spawnQ.length;
    const sleeper = zSpawn(ZTYPE.walker, 16, 16, false);
    bDestroy(hive());
    checkPair();
    expect(Z.state[sleeper]).toBe(ZSTATE.active);
    expect(Z.n).toBe(active + 3);
    expect(G.wave).toBe(HELL.waves);
    expect(G.night).toBe(true);
    expect(G.spawnQ.every((q) => q.t <= G.time && q.wave >= k)).toBe(true);
    const expected = Array(HELL.waves + 1).fill(0);
    expected[k] = remaining;
    for (let w = k + 1; w <= HELL.waves; w++) expected[w] = waveSize(w) + eliteCount(w) + Number(hasChampion(w));
    const seen = Array(HELL.waves + 1).fill(0);
    const base = Z.n;
    for (let step = 0; step < 200 && G.spawnQ.length; step++) {
      waveClock();
      spawnFromQueue();
      while (Z.n > base) {
        seen[Z.wave[Z.n - 1]]++;
        zRemove(Z.n - 1);
      }
      if (!step) expect(seen.slice(k).every((n) => n > 0)).toBe(true);
    }
    expect(G.spawnQ).toHaveLength(0);
    expect(seen).toEqual(expected);
    checkPair();
  },
);

test('a full crowd reserves both boss slots at the saved ruin before admitting reinforcements', () => {
  newGame(HELL.v, 3);
  start(1);
  while (Z.n < MAXZ) zSpawn(ZTYPE.walker, 28, 16);
  bDestroy(hive());
  const saved = saveGame();
  const resume = () => {
    zRemove(Z.n - 1);
    spawnFromQueue();
    expect(G.bossId).toBe(-1);
    expect(queuedFather()?.t).toBe(G.time);
    zRemove(Z.n - 1);
    spawnFromQueue();
    checkPair();
    expect(Z.n).toBe(MAXZ);
    return stateHash();
  };
  const hash = resume();
  loadGame(saved);
  expect(resume()).toBe(hash);
});

test('a deployed king stays put and a dead king is never replaced during the Father countdown', () => {
  for (const dead of [false, true]) {
    newGame(HELL.v, 3);
    zClear();
    start(HELL.kingWave);
    G.time += WAVE_DEF.bossDelay;
    spawnFromQueue();
    const id = G.bossId;
    const i = zRowOf(id, -1);
    expect(i).toBeGreaterThanOrEqual(0);
    if (dead) zDamage(i, Z.mhp[i] * 10, 'normal');
    const x = Z.x[i];
    start(HELL.waves);
    expect(queuedFather()).toBeDefined();
    const pending = G.spawnQ.length;
    bDestroy(hive());
    expect(livingFather()).toBeGreaterThanOrEqual(0);
    expect(G.spawnQ.length).toBe(pending - 1);
    expect(G.bossDead).toBe(dead);
    expect(G.bossId).toBe(id);
    expect(Z.x[i]).toBe(x);
  }
});
