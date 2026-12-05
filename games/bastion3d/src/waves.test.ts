// Wave rules: size and spawn edge, final wave with the boss, victory.
import { expect, test } from 'vitest';
import { command } from './commands.ts';
import { WAVES } from './data/game.ts';
import { G } from './game-state.ts';
import { freshGame, runSim } from './test-fixtures.ts';
import { waveSize } from './waves.ts';
import { Z, zDamage, zIndexOf, zKill } from './zombies.ts';

test('wave 1: 75 walkers from the map edge', () => {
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
  expect([G.wave, n, waveSize(1)]).toEqual([1, 75, 75]);
  expect(edge).toBeGreaterThanOrEqual(n * 0.8);
});

test('final wave: 1200 walkers and the boss; killing everything wins', () => {
  freshGame();
  G.wave = WAVES - 1;
  G.nextWave = G.time;
  runSim(10, () => G.bossId >= 0);
  const bi = zIndexOf(G.bossId);
  expect(Z.hp[bi]).toBe(8000);
  runSim(4);
  for (const q of G.spawnQ) q.t = 0;
  runSim(0.1);
  expect(Z.n).toBeGreaterThanOrEqual(1150);
  zDamage(zIndexOf(G.bossId), 1e6);
  expect(G.bossDead).toBe(true);
  for (let i = 0; i < Z.n; i++) if (Z.state[i] < 2) zKill(i);
  runSim(0.2);
  expect([G.over, G.won]).toEqual([true, true]);
  expect(command({ t: 'callWave' })).not.toBe('');
});
