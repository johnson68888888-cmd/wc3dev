// Wave rules: size by difficulty, mix, sides and spawn edge, the warning, final wave with the boss, victory.

import { expect, test } from 'vitest';
import { bossIndex } from './boss.ts';
import { command } from './commands.ts';
import { DIFFICULTIES, WAVE_DEF, WAVES } from './data/game.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { E, EV } from './events.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { freshGame, runSim } from './test-fixtures.ts';
import { waveClock, waveSize } from './waves.ts';
import { MAXZ, Z, ZSTATE, zDamage, zKill, zRemove, zSpawn } from './zombies.ts';

test('wave 1: base + perWave walkers from the map edge', () => {
  freshGame();
  expect(command({ t: 'callWave' })).toBe('');
  runSim(25, () => !G.spawnQ.length && G.wave === 1);
  let n = 0;
  let edge = 0;
  for (let i = 0; i < Z.n; i++) {
    if (Z.wave[i] !== 1) continue;
    n++;
    if (Math.max(Math.abs(Z.x[i]), Math.abs(Z.z[i])) > 60) edge++;
  }
  expect([G.wave, n, waveSize(1)]).toEqual([1, waveSize(1), WAVE_DEF.size.base + WAVE_DEF.size.perWave]);
  expect(edge).toBeGreaterThanOrEqual(n * 0.8);
});

test('final wave: the final size of walkers and the boss; killing everything wins', () => {
  freshGame();
  G.wave = WAVES - 1;
  G.nextWave = G.time;
  runSim(10, () => G.bossId >= 0);
  const bi = bossIndex();
  expect(Z.hp[bi]).toBe(ZT[ZTYPE.boss].hp);
  runSim(4);
  for (const q of G.spawnQ) q.t = 0;
  runSim(0.1);
  expect(Z.n).toBeGreaterThanOrEqual(WAVE_DEF.size.final * 0.95);
  zDamage(bossIndex(), 1e6);
  expect(G.bossDead).toBe(true);
  for (let i = 0; i < Z.n; i++) if (Z.state[i] !== ZSTATE.dying) zKill(i);
  runSim(0.2);
  expect([G.over, G.won]).toEqual([true, true]);
  expect(command({ t: 'callWave' })).not.toBe('');
});

/** Starts wave k in a fresh game; its spawns are in G.spawnQ. */
function startWave(k: number): typeof G.spawnQ {
  freshGame();
  G.wave = k - 1;
  G.nextWave = G.time;
  waveClock();
  return G.spawnQ;
}

/** Zombie types queued by wave k, counted by type (0 walker, 1 runner, 2 fat). */
function waveMix(k: number): number[] {
  const n = [0, 0, 0];
  for (const q of startWave(k)) n[q.type]++;
  return n;
}

test('sides: one map side until wave 5, then two; the final wave all four', () => {
  const sides = (k: number): number => new Set(startWave(k).map((q) => q.side)).size;
  expect(WAVE_DEF.twoSidesFrom).toBe(5);
  expect([sides(1), sides(4), sides(5), sides(8), sides(WAVES)]).toEqual([1, 1, 2, 2, 4]);
});

test('mix: runners join from wave 2, fats from wave 4', () => {
  expect([WAVE_DEF.runners.from, WAVE_DEF.fats.from]).toEqual([2, 4]);
  const [w1, w2, w4] = [waveMix(1), waveMix(2), waveMix(4)];
  expect(w1.slice(1)).toEqual([0, 0]);
  expect([w2[1] > 0, w2[2]]).toEqual([true, 0]);
  expect([w4[1] > 0, w4[2] > 0]).toEqual([true, true]);
});

test('warning: once, 30 s before the wave', () => {
  freshGame();
  const t0 = G.time;
  G.nextWave = t0 + 40;
  const warned: number[] = [];
  runSim(45, undefined, () => {
    for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.waveWarn) warned.push(G.time - t0);
  });
  expect(WAVE_DEF.warnBefore).toBe(30);
  expect(warned.length).toBe(1);
  expect(warned[0]).toBeCloseTo(10, 1);
  expect(G.wave).toBe(1);
});

test('difficulty multiplies wave sizes: (40 + 35k) x difficulty, final 1200 x difficulty', () => {
  const sizes = DIFFICULTIES.map(({ v }) => {
    newGame(v);
    return [waveSize(1), waveSize(4), waveSize(WAVES)];
  });
  expect(sizes).toEqual([
    [45, 108, 720],
    [75, 180, 1200],
    [113, 270, 1800],
    [165, 396, 2640],
  ]);
});

test('full horde store: queued zombies and the boss wait for room instead of being dropped', () => {
  freshGame();
  G.wave = WAVES - 1;
  G.nextWave = G.time;
  runSim(0.1);
  while (Z.n < MAXZ) zSpawn(ZTYPE.walker, 0, 0, false);
  const queued = G.spawnQ.length;
  for (const q of G.spawnQ) q.t = 0;
  G.bossSpawnT = G.time;
  runSim(0.1);
  expect([G.spawnQ.length, G.bossId]).toEqual([queued, -1]);
  for (let k = 0; k < queued + 1; k++) zRemove(Z.n - 1);
  runSim(0.1);
  expect(G.spawnQ.length).toBe(0);
  expect(G.bossId).toBeGreaterThan(0);
});
