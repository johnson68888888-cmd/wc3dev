// Army upkeep: gold income scales by upkeepFactor(army size) each economy tick; wood and the hero are exempt.
import { expect, test } from 'vitest';
import { BDEF } from './data/buildings.ts';
import { ECO_TICK } from './data/game.ts';
import { UPKEEP, upkeepFactor, upkeepGold } from './data/upkeep.ts';
import { G } from './game-state.ts';
import { incomeLines } from './hud/income.ts';
import { freshGame, runSim } from './test-fixtures.ts';
import { armySize, SOL, uSpawn } from './units.ts';

function payout(): [number, number] {
  G.gold = 0;
  G.wood = 0;
  G.ecoT = ECO_TICK;
  runSim(ECO_TICK + 0.02);
  return [G.gold, G.wood];
}

test('upkeepFactor: 1 up to free, then each tier, floored at the last', () => {
  expect(UPKEEP.tiers[0].over).toBe(UPKEEP.free);
  expect(upkeepFactor(0)).toBe(1);
  expect(upkeepFactor(UPKEEP.free)).toBe(1);
  for (const t of UPKEEP.tiers) {
    expect(upkeepFactor(t.over)).toBeGreaterThan(t.factor);
    expect(upkeepFactor(t.over + 1)).toBe(t.factor);
  }
  expect(upkeepFactor(10_000)).toBe(UPKEEP.tiers[UPKEEP.tiers.length - 1].factor);
});

test('eco tick pays reduced gold for a big army, wood unaffected, hero not counted', () => {
  freshGame();
  const [g0, w0] = payout();
  expect([g0, w0]).toEqual([BDEF.cc.ig, BDEF.cc.iw]);
  const base = armySize();
  for (let i = base; i < UPKEEP.free + 1; i++) uSpawn('ranger', 0, 0);
  expect(armySize()).toBe(UPKEEP.free + 1);
  const [g1, w1] = payout();
  expect(g1).toBe(Math.round(BDEF.cc.ig * UPKEEP.tiers[0].factor));
  expect(w1).toBe(BDEF.cc.iw);
  uSpawn('hero', 0, 0);
  expect(SOL.some((s) => s.alive && s.def.hero)).toBe(true);
  expect(armySize()).toBe(UPKEEP.free + 1);
});

test('income tip names the army size and factor only when upkeep bites', () => {
  const b = { rows: [], gold: 120, wood: 0 };
  const act = { gold: 0, wood: 0, span: 0 };
  expect(incomeLines(b, 'gold', act, { size: 3, factor: 1 }).some((l) => l.includes('军队'))).toBe(false);
  expect(incomeLines(b, 'gold', act, { size: 30, factor: 0.7 }).some((l) => l.includes('×0.7'))).toBe(true);
  expect(incomeLines(b, 'wood', act, { size: 30, factor: 0.7 }).some((l) => l.includes('军队'))).toBe(false);
});

test('upkeepGold matches the gold paid per tick at each tier', () => {
  freshGame();
  const inc = BDEF.cc.ig;
  for (const size of [0, UPKEEP.free, ...UPKEEP.tiers.map((t) => t.over + 1)]) {
    while (armySize() < size) uSpawn('ranger', 0, 0);
    const [paid] = payout();
    expect(upkeepGold(G.incG, armySize())).toBe(paid);
    expect(upkeepGold(inc, size)).toBe(Math.round(inc * upkeepFactor(size)));
  }
});
