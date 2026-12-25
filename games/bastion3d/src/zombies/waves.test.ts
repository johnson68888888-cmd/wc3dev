// Wave rules: size by difficulty, hp per wave, mix, sides and spawn edge, the warning, final wave, victory.

import { expect, test, vi } from 'vitest';
import { bossIndex } from '../boss/boss.ts';
import { DIFFICULTIES, WAVE_DEF, WAVES } from '../data/game.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { fDist } from '../world/flow.ts';
import { CAMP, cellIdx } from '../world/grid.ts';
import { waveHp } from './wave-growth.ts';
import { spawnDormant, spawnFromQueue, waveClock, waveSize } from './waves.ts';
import { zDamage, zKill } from './zombie-damage.ts';
import { MAXZ, Z, ZSTATE, zClear, zRemove, zSpawn } from './zombies.ts';

const DORMANT_BUDGET_MS = 50;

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

test('wave zombies get tougher: wave k has hp x (1 + hpPerWave (k - 1))', () => {
  freshGame();
  const hp = (k: number): number[] => {
    expect(command({ t: 'callWave' })).toBe('');
    runSim(40, () => !G.spawnQ.length && G.wave === k);
    const out = new Set<number>();
    for (let i = 0; i < Z.n; i++)
      if (Z.wave[i] === k && Z.rank[i] === 0 && Z.type[i] === ZTYPE.walker) out.add(Z.mhp[i]);
    return [...out];
  };
  const walker = ZT[ZTYPE.walker].hp;
  expect(hp(1)).toEqual([walker]);
  expect(hp(2)).toEqual([Math.fround(walker * (1 + WAVE_DEF.hpPerWave))]);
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
  zDamage(bossIndex(), 1e6, 'chaos');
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
  for (const q of startWave(k)) if (!q.elite) n[q.type]++;
  return n;
}

test('sides: one map side until twoSidesFrom, then two; the final wave all four', () => {
  const sides = (k: number): number => new Set(startWave(k).map((q) => q.side)).size;
  const two = WAVE_DEF.twoSidesFrom;
  expect([sides(1), sides(two - 1), sides(two), sides(WAVES - 1), sides(WAVES)]).toEqual([1, 1, 2, 2, 4]);
});

test('mix: runners join from runners.from, fats from fats.from', () => {
  const [r, f] = [WAVE_DEF.runners.from, WAVE_DEF.fats.from];
  expect(r).toBeLessThan(f);
  expect(waveMix(r - 1).slice(1)).toEqual([0, 0]);
  expect([waveMix(r)[1] > 0, waveMix(f - 1)[2]]).toEqual([true, 0]);
  expect([waveMix(f)[1] > 0, waveMix(f)[2] > 0]).toEqual([true, true]);
});

test('warning: once, warnBefore s before the wave', () => {
  freshGame();
  const t0 = G.time;
  G.nextWave = t0 + WAVE_DEF.warnBefore + 10;
  const warned: number[] = [];
  runSim(WAVE_DEF.warnBefore + 15, undefined, () => {
    for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.waveWarn) warned.push(G.time - t0);
  });
  expect(warned.length).toBe(1);
  expect(warned[0]).toBeCloseTo(10, 1);
  expect(G.wave).toBe(1);
});

test('difficulty multiplies wave sizes: (base + perWave k) x difficulty, final x difficulty', () => {
  const { base, perWave, final } = WAVE_DEF.size;
  for (const { v } of DIFFICULTIES) {
    newGame(v);
    const want = [base + perWave, base + perWave * 4, final].map((n) => Math.round(n * v));
    expect([waveSize(1), waveSize(4), waveSize(G.rules.waves)]).toEqual(want);
  }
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

test('a zombie queued by wave k spawns with wave k hp even after wave k + 1 started', () => {
  const q = startWave(1);
  expect(q.every((s) => s.wave === 1)).toBe(true);
  G.wave = 2;
  for (const s of q) s.t = 0;
  spawnFromQueue();
  const hps = new Set<number>();
  for (let i = 0; i < Z.n; i++) if (Z.rank[i] === 0 && Z.type[i] === ZTYPE.walker) hps.add(Z.mhp[i]);
  expect([...hps]).toEqual([Math.fround(ZT[ZTYPE.walker].hp * waveHp(1))]);
});

test('boss spawns at finite coordinates when its side has no spawn cells', () => {
  freshGame();
  G.wave = WAVES - 1;
  G.nextWave = G.time;
  runSim(0.1);
  G.sideCells[G.bossSide] = [];
  G.bossSpawnT = G.time;
  spawnFromQueue();
  expect(G.bossId).toBeGreaterThan(0);
  for (let i = 0; i < Z.n; i++) expect(Number.isFinite(Z.x[i]) && Number.isFinite(Z.z[i])).toBe(true);
});

test('a seeded game with waves called every 400 steps never has a non-finite zombie position', () => {
  newGame(0.6, 7);
  command({ t: 'build', key: 'tower', x: 7, z: 7 });
  command({ t: 'build', key: 'tower', x: -7, z: 7 });
  let bad = 0;
  for (let s = 0; s < 13900; s++) {
    if (s % 400 === 0) command({ t: 'callWave' });
    simStep(1 / SIM_HZ);
    for (let i = 0; i < Z.n; i++) if (!Number.isFinite(Z.x[i]) || !Number.isFinite(Z.z[i])) bad++;
  }
  expect(bad).toBe(0);
}, 60_000);

// Hashes repinned when stateHash began covering qt, rally, soldier corpse fields and the wave queue (W-240).
// Repinned again when stateHash began covering G.wet (W-264: G_NUMS).
// Repinned again when stateHash began covering soldier tired / tiredAt (W-267: SOL_NUMS).
// Repinned again when stateHash began covering G.snow (W-315: G_NUMS) and when smoke clouds were removed.
// Repinned again after the WC3 fun overhaul (runes, tech, streaks, boss phases, blademaster).
// Repinned again when rubble left the rules and the buildings (same sim).
// Repinned again when camp tiers spread over the camp band (CAMPS.tiers upTo as a band share).
// Repinned when four hero upgrade tracks replaced the five stone counters.
// Camp tier and refill time are hashed. Five more guards find free cells on the large map.
// Rune positions now use deterministic trigonometry. The counts and budgets stay unchanged.
// The crowned stag's camp joined the large map; his state is hashed.
// What dresses the domains stands on the ground the camps and sleepers are drawn from.
// The hive, the nests and the works of the horde stand on wider ground, which fewer sleepers share.
test('dormant spawn: pinned zombie count and state hash (default map, large map), large map within budget', () => {
  newGame(1);
  expect([Z.n, G.camps.length, stateHash()]).toEqual([654, 9, 'ea9e9d15']);
  newGame(1, 1, { ...DEFAULT_MAP, size: 'large' });
  expect([Z.n, G.camps.length, stateHash()]).toEqual([1408, 22, '132ee48c']);
  let best = Number.POSITIVE_INFINITY;
  for (let k = 0; k < 5; k++) {
    zClear();
    const t0 = performance.now();
    spawnDormant(1);
    best = Math.min(best, performance.now() - t0);
  }
  process.stderr.write(`spawnDormant large map: ${best.toFixed(2)} ms (budget ${DORMANT_BUDGET_MS} ms)\n`);
  expect(best).toBeLessThan(DORMANT_BUDGET_MS);
});

test('draining a 3000-entry spawn queue never calls Array.prototype.shift', () => {
  startWave(1).length = 0;
  const rows = Array.from({ length: 3000 }, (_, k) => ({ side: k % 4, type: ZTYPE.walker, t: 0, elite: 0, wave: 1 }));
  G.spawnQ.push(...rows);
  const shift = vi.spyOn(Array.prototype, 'shift');
  try {
    while (G.spawnQ.length) {
      const before = G.spawnQ.length;
      spawnFromQueue();
      if (G.spawnQ.length === before) zRemove(Z.n - 1);
    }
    expect(shift).toHaveBeenCalledTimes(0);
  } finally {
    shift.mockRestore();
  }
});

test('a seeded night: queue draining keeps the state hash after 400 steps', () => {
  newGame(0.6, 7);
  command({ t: 'callWave' });
  for (let s = 0; s < 400; s++) simStep(1 / SIM_HZ);
  expect([G.spawnQ.length, Z.n, stateHash()]).toEqual([0, 589, '1a23d4c7']);
});

test('no sleeper starts on a cell the flow field cannot reach (it would never wake or move)', () => {
  const maps = [
    { seed: 8, size: 'large', water: 'sea', relief: 'highland' },
    { seed: 4, size: 'medium', water: 'lakes', relief: 'highland' },
  ] as const;
  for (const m of maps) {
    newGame(1, 1, { ...DEFAULT_MAP, ...m });
    let stuck = 0;
    for (let i = 0; i < Z.n; i++) if (fDist[cellIdx(Z.x[i], Z.z[i])] === Number.POSITIVE_INFINITY) stuck++;
    expect(stuck, `${m.size} ${m.water} ${m.relief} seed ${m.seed}`).toBe(0);
  }
});

test('huge & giant maps at nightmare difficulty never starve waves and wave 1 reaches camp before dawn', () => {
  const cases = [
    { size: 'huge' as const, spawn: 'random' as const, campMul: 2 },
    { size: 'giant' as const, spawn: 'edge' as const, campMul: 1 },
  ];
  for (const c of cases) {
    newGame(2.2, 42, { ...DEFAULT_MAP, size: c.size, spawn: c.spawn }, { ...DEFAULT_RULES, campMul: c.campMul });
    expect(Z.n).toBeLessThan(MAXZ - 2600);
    expect(command({ t: 'callWave' })).toBe('');
    runSim(45, () => {
      if (G.spawnQ.length > 0) return false;
      for (let i = 0; i < Z.n; i++)
        if (Z.wave[i] === 1 && Z.state[i] === ZSTATE.active && Math.hypot(Z.x[i] - CAMP.x, Z.z[i] - CAMP.z) < 18)
          return true;
      return false;
    });
    expect(G.spawnQ.length).toBe(0);
    let reached = 0;
    for (let i = 0; i < Z.n; i++) if (Z.wave[i] === 1 && Math.hypot(Z.x[i] - CAMP.x, Z.z[i] - CAMP.z) < 22) reached++;
    expect(reached + G.kills, `${c.size} ${c.spawn}`).toBeGreaterThan(0);
  }
});
