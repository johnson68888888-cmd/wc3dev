// One shared ledger feeds decisions and tips, independent of render ticks and reversible orders.

import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { CITY, CITY_ECON as E } from '../data/ai.ts';
import { ECO_TICK } from '../data/game.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { freshGame, runSim } from '../dev/test-fixtures.ts';
import { IN, LEDGER_SECONDS, ledgerSpan, recentFlow, runGain, runSample, runSettle } from '../meta/run-stats.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { needsTimber, projectedStock } from './city-economy.ts';

test('the last minute rolls over and survives load, including refunded orders', () => {
  freshGame();
  const w = wallet(HUMAN);
  for (let t = 1; t <= LEDGER_SECONDS + 1; t++) {
    G.step = t * SIM_HZ;
    w.gold -= t === 1 ? 10 : 1;
    w.wood += 2;
    runSettle();
    runSample(0);
  }
  expect(ledgerSpan()).toBe(LEDGER_SECONDS);
  expect(recentFlow('gold', 'out')).toBe(LEDGER_SECONDS);
  expect(recentFlow('wood', 'in')).toBe(LEDGER_SECONDS * 2);
  const hash = stateHash();
  const saved = saveGame();
  freshGame();
  expect(ledgerSpan()).toBe(0);
  loadGame(saved);
  expect(stateHash()).toBe(hash);
  expect(recentFlow('gold', 'out')).toBe(LEDGER_SECONDS);
  const current = wallet(HUMAN);
  current.gold += LEDGER_SECONDS;
  runGain(IN.refund, LEDGER_SECONDS, 0);
  runSettle();
  runSample(0);
  expect(projectedStock('gold')).toBeCloseTo(current.gold + (E.horizon * G.income[HUMAN].gold) / ECO_TICK);
});

test('an empty forecast calls for wood, a large stock stops extra mills', () => {
  freshGame();
  const w = wallet(HUMAN);
  G.income[HUMAN].wood = 0;
  w.wood = E.woodBuffer - 1;
  expect(needsTimber()).toBe(true);
  w.wood = E.timberCeiling;
  expect(needsTimber()).toBe(false);
});

test('L3 turns surplus timber into gold income beyond the initial house target', () => {
  newGame(1, 5, DEFAULT_MAP, { ...DEFAULT_RULES, horde: 'off' });
  expect(command({ t: 'deputy', level: 3, on: true })).toBe('');
  runSim(LEDGER_SECONDS * 4);
  const homes = BLD.filter((b) => b.alive && b.done && b.f === HUMAN && b.def.key === 'house');
  expect(homes.length).toBeGreaterThan(CITY.houses);
  expect(homes.length).toBeLessThanOrEqual(E.maxHouses);
  expect(G.hero.summoned).toBe(false);
});
