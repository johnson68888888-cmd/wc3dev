// Boss 3-phase fight (elite summon, charge rush, enrage + Death Nova), themed waves and kill-streak frenzy tiers.
import { expect, test } from 'vitest';
import { STREAK_TIERS, STREAK_WINDOW } from '../data/streak.ts';
import { waveTheme } from '../data/wave-themes.ts';
import { BOSS_PHASE, ZRANK, ZTYPE } from '../data/zombies.ts';
import { dummy, runSim, withHero } from '../dev/test-fixtures.ts';
import { streakMul } from '../meta/tech-bonuses.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { rollShot } from '../units/combat-stats.ts';
import { uSpawn } from '../units/units.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zId, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { BOSS, bossSpawned } from './boss-state.ts';

test('boss transitions through phases 1 -> 2 (summons elite guards) -> 3 (fires Death Nova)', () => {
  const { hero } = withHero();
  const bi = zSpawn(ZTYPE.boss, hero.x + 8, hero.z, true, G.rules.waves);
  G.bossId = zId(bi);
  bossSpawned();
  BOSS.act = 'walk';
  BOSS.roarT = -1e9;
  expect(BOSS.phase).toBe(1);
  // Drop boss below 70% HP -> phase 2 summons elite runners
  Z.hp[bi] = Z.mhp[bi] * (BOSS_PHASE.p2Hp - 0.05);
  zIndex();
  runSim(0.1);
  expect(BOSS.phase).toBe(2);
  let elites = 0;
  for (let i = 0; i < Z.n; i++) if (Z.rank[i] === ZRANK.elite) elites++;
  expect(elites).toBeGreaterThanOrEqual(2);
  // Drop boss below 35% HP -> phase 3 unleashes Death Nova
  const row = zRowOf(G.bossId, bi);
  Z.hp[row] = Z.mhp[row] * (BOSS_PHASE.p3Hp - 0.05);
  let sawNova = false;
  runSim(
    3,
    () => sawNova,
    () => {
      for (let k = 0; k < EV.n; k++) if (EV.kind[k] === E.bossNova) sawNova = true;
    },
  );
  expect(BOSS.phase).toBe(3);
  expect(sawNova).toBe(true);
});

test('kill streak frenzy boosts army damage by tier and decays cleanly after STREAK_WINDOW', () => {
  withHero();
  const ranger = uSpawn('ranger', 0, 8);
  const baseDmg = rollShot(ranger).dmg;
  expect(streakMul()).toBe(1);
  for (let k = 0; k < STREAK_TIERS[0].kills; k++) {
    const zi = dummy(10 + (k % 5), 10 + Math.floor(k / 5), ZTYPE.walker);
    Z.hp[zi] = 1;
    zDamage(zi, 10, 'chaos');
  }
  expect(G.streak).toBe(STREAK_TIERS[0].kills);
  expect(G.streakTier).toBe(0);
  expect(rollShot(ranger).dmg).toBeCloseTo(baseDmg * (1 + STREAK_TIERS[0].dmgMul), 4);
  const h0 = stateHash();
  loadGame(saveGame());
  expect(stateHash()).toBe(h0);
  runSim(STREAK_WINDOW + 0.2);
  expect(G.streak).toBe(0);
  expect(G.streakTier).toBe(-1);
});

test('themed waves supply distinct Chinese titles for waves 1-9', () => {
  const titles = new Set(Array.from({ length: 9 }, (_, i) => waveTheme(i + 1).title));
  expect(titles.size).toBe(9);
});
