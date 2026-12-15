// Income breakdown: rows sum to the displayed per-minute income (G.income[HUMAN].gold / G.income[HUMAN].wood),
// last-minute actual window.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { findSpot, freshGame } from '../dev/test-fixtures.ts';
import { IN, IN_COUNT, RS, RUN, runGain, runReset, runSettle } from '../meta/run-stats.ts';
import { HUMAN } from '../sim/faction.ts';
import { ecoRecalc } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { ACTUAL_SPAN, breakdown, earnedLines, IncomeLog, type IncomeSource, incomeLines } from './income.ts';

function liveSources(): IncomeSource[] {
  return BLD.filter((b) => b.alive && b.done).map((b) => ({
    key: b.def.key,
    name: b.def.name,
    gold: b.def.ig || 0,
    wood: (b.def.iw || 0) + (b.def.key === 'saw' ? b.woodRate : 0),
  }));
}

test('rows sum to the per-minute income of the economy', () => {
  freshGame();
  for (const key of ['house', 'house', 'saw'] as const) {
    const [x, z] = findSpot(key);
    placeBuilding(key, x, z, true);
  }
  ecoRecalc();
  const b = breakdown(liveSources(), ECO_TICK);
  expect(b.gold).toBeCloseTo((G.income[HUMAN].gold * 60) / ECO_TICK);
  expect(b.wood).toBeCloseTo((G.income[HUMAN].wood * 60) / ECO_TICK);
  expect(b.rows.reduce((t, r) => t + r.gold, 0)).toBeCloseTo(b.gold);
  expect(b.rows.find((r) => r.name === BDEF.house.name)?.count).toBe(2);
});

test('breakdown: sources without income make no row; richest row first', () => {
  const b = breakdown(
    [
      { key: 'a', name: 'A', gold: 1, wood: 0 },
      { key: 'b', name: 'B', gold: 0, wood: 0 },
      { key: 'c', name: 'C', gold: 5, wood: 0 },
    ],
    5,
  );
  expect(b.rows.map((r) => r.name)).toEqual(['C', 'A']);
  expect(b.gold).toBe(72);
});

test('income log: actual covers the last minute only; a clock reset starts over', () => {
  const log = new IncomeLog();
  for (let t = 0; t <= 100; t += 10) log.add(t, t * 2, t);
  const a = log.last();
  expect(a.span).toBeGreaterThanOrEqual(ACTUAL_SPAN);
  expect(a.span).toBeLessThan(ACTUAL_SPAN + 10 + 1);
  expect(a.gold).toBe(a.span * 2);
  log.add(3, 0, 0);
  expect(log.last().span).toBe(0);
});

test('lines: a row per source, the total, then the actual', () => {
  const b = breakdown([{ key: 'cc', name: '营', gold: 10, wood: 0 }], ECO_TICK);
  const lines = incomeLines(b, 'gold', { gold: 100, wood: 0, span: 60 });
  expect(lines).toHaveLength(3);
  expect(lines[1]).toContain(`+${b.gold}`);
  expect(incomeLines(b, 'gold', { gold: 0, wood: 0, span: 0 })[2]).toContain('统计中');
});

test('earned rows by source sum to the run goldIn / woodIn through settles', () => {
  freshGame();
  runReset();
  wallet(HUMAN).gold += 30;
  runGain(IN.eco, 30, 0);
  runSettle();
  wallet(HUMAN).gold += 50;
  wallet(HUMAN).wood += 7;
  runGain(IN.camp, 50, 0);
  runSettle();
  wallet(HUMAN).gold -= 20;
  runSettle();
  wallet(HUMAN).gold += 5; // a gain nobody named
  runSettle();
  const g = RUN.subarray(RS.goldBy, RS.goldBy + IN_COUNT);
  const w = RUN.subarray(RS.woodBy, RS.woodBy + IN_COUNT);
  expect(g.reduce((t, v) => t + v, 0)).toBe(RUN[RS.goldIn]);
  expect(w.reduce((t, v) => t + v, 0)).toBe(RUN[RS.woodIn]);
  expect([g[IN.eco], g[IN.camp], g[IN.other]]).toEqual([30, 50, 5]);
  expect(RUN[RS.goldOut]).toBe(20);
  const lines = earnedLines('gold', g);
  expect(lines).toHaveLength(4);
  expect(lines[3]).toContain('85');
});
