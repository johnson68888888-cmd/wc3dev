// Night rules: dusk before each wave and dawn after it, faster and harder-hitting zombies, shorter sight, elites and
// champions in night waves.

import { expect, test } from 'vitest';
import { LEGION_STATS } from '../data/foe-stats.ts';
import { WAVES } from '../data/game.ts';
import { LOOT_SRC } from '../data/loot.ts';
import { ELITE, NIGHT, NIGHT_WAVE } from '../data/night.ts';
import { UDEF } from '../data/units.ts';
import { ZRANK, ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { waveHp } from '../zombies/wave-growth.ts';
import { waveClock } from '../zombies/waves.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { zPow, zShownPow } from '../zombies/zombie-power.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { eliteCount, hasChampion } from './night.ts';

const STEP = 0.05;

test('night falls NIGHT.dusk s before a wave and dawn breaks NIGHT.len s after it starts', () => {
  freshGame();
  G.nextWave = G.time + 40;
  const due = G.nextWave;
  runSim(60, () => G.night);
  expect(G.time).toBeGreaterThanOrEqual(due - NIGHT.dusk - STEP);
  expect(G.time).toBeLessThanOrEqual(due - NIGHT.dusk + STEP);
  runSim(60, () => G.wave === 1);
  const start = G.time;
  expect(runSim(NIGHT.len + 1, () => !G.night)).toBe(true);
  expect(G.time - start).toBeCloseTo(NIGHT.len, 0);
});

test('a wave called early brings the night at once; the final wave night never ends', () => {
  freshGame();
  G.nextWave = G.time + 120;
  runSim(0.1);
  expect(G.night).toBe(false);
  G.nextWave = G.time;
  runSim(0.1);
  expect([G.wave, G.night]).toEqual([1, true]);
  G.wave = WAVES - 1;
  G.nextWave = G.time;
  runSim(NIGHT.len + 5);
  expect([G.wave, G.night]).toEqual([WAVES, true]);
});

/** Distance a walker covers in `sec` s from far out, walking toward the camp. */
function walked(night: boolean, sec: number): number {
  freshGame(true);
  G.night = night;
  G.nextWave = 1e9;
  G.dawnAt = 0;
  const i = zSpawn(ZTYPE.walker, 0, 50);
  runSim(sec);
  return 50 - Z.z[i];
}

test('at night zombies walk NIGHT.spd times faster and hit NIGHT.dmg times harder', () => {
  const ratio = walked(true, 4) / walked(false, 4);
  expect(ratio).toBeGreaterThan(NIGHT.spd * 0.95);
  expect(ratio).toBeLessThan(NIGHT.spd * 1.05);
  freshGame();
  const i = zSpawn(ZTYPE.walker, 0, 50);
  expect(zPow(i)).toBe(1);
  G.night = true;
  expect(zPow(i)).toBe(NIGHT.dmg);
});

test('sight shrinks at night: a ranger ignores a zombie beyond range × NIGHT.sight', () => {
  const d = UDEF.ranger.range * ((1 + NIGHT.sight) / 2);
  for (const night of [true, false]) {
    freshGame(true);
    G.night = night;
    uSpawn('ranger', 0, 6);
    const i = zSpawn(ZTYPE.walker, 0, 6 + d);
    Z.stun[i] = 1e9;
    runSim(3);
    expect(Z.hp[i] < ZT[ZTYPE.walker].hp).toBe(!night);
  }
});

/** Starts wave k in a fresh game; its spawns are in G.spawnQ. */
function startWave(k: number): typeof G.spawnQ {
  freshGame();
  G.wave = k - 1;
  G.nextWave = G.time;
  waveClock();
  return G.spawnQ;
}

test('elites join waves from NIGHT_WAVE.from; a champion leads every champEvery-th wave and drops an item', () => {
  for (let k = 1; k <= WAVES; k++) {
    const q = startWave(k);
    expect(q.filter((s) => s.elite === ZRANK.elite).length).toBe(eliteCount(k));
    expect(q.filter((s) => s.elite === ZRANK.champion).length).toBe(hasChampion(k) ? 1 : 0);
  }
  expect(eliteCount(NIGHT_WAVE.from - 1)).toBe(0);
  expect(hasChampion(NIGHT_WAVE.champEvery)).toBe(true);
  for (const s of startWave(NIGHT_WAVE.champEvery)) s.t = 0;
  runSim(0.1);
  const c = [...Array(Z.n).keys()].find((i) => Z.rank[i] === ZRANK.champion) ?? -1;
  expect(Z.mhp[c]).toBe(LEGION_STATS.C01.hp * waveHp(NIGHT_WAVE.champEvery));
  wallet(HUMAN).gold = 0;
  const gold = wallet(HUMAN).gold;
  zKill(c);
  expect(wallet(HUMAN).gold - gold).toBe(ELITE[2].gold);
  expect(G.loot.drops.length).toBe(LOOT_SRC.midBoss.n);
});

test('a zombie panel shows the night blow multiplier, the boss its plain slam (it never takes zPow)', () => {
  freshGame();
  G.night = true;
  const w = zSpawn(ZTYPE.walker, 30, 30);
  const b = zSpawn(ZTYPE.boss, 40, 40);
  expect(zShownPow(w)).toBe(NIGHT.dmg);
  expect(zShownPow(b)).toBe(1);
});
