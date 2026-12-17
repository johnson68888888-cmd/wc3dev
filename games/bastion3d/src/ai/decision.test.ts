// Curves, decision recording, cooldowns, reserve assignments and campaign overrides without AI randomness.
import { expect, test } from 'vitest';
import { PHASE } from '../data/army.ts';
import { choosePlan, townPlans } from '../data/plan-book.ts';
import { decisionLog, recordDecisions } from '../dev/decision-trace.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { mobileSupport } from './army.ts';
import { freshArmy } from './army-state.ts';
import { type Brain, type BrainAction, freshMemory, think } from './brain.ts';
import { addCandidate, createCandidates, scoreRow, setInput } from './utility.ts';

test('weighted nonlinear factors stay bounded, monotonically crossing a chosen midpoint', () => {
  const c = createCandidates(1, 1);
  const i = addCandidate(c, 0, 0);
  setInput(c, i, 0, 0.25);
  const score = (curve: 'power' | 'sigmoid' | 'offset', amount: number, at = 0.5) =>
    scoreRow(c, i, 1, [{ in: 0, w: 1, curve, amount, at }]);
  expect(score('power', 2)).toBe(0.0625);
  expect(score('offset', 0.25)).toBe(0.5);
  expect(score('offset', -1)).toBe(0);
  expect(score('offset', 1)).toBe(1);
  expect(score('sigmoid', 10, 0.25)).toBe(0.5);
  expect(score('sigmoid', 10)).toBeLessThan(0.5);
  setInput(c, i, 0, 0.75);
  expect(score('sigmoid', 10)).toBeGreaterThan(0.5);
});

test('inertia keeps the same target, then one thought off, recorded without extra draws', () => {
  freshGame();
  const mem = freshMemory();
  mem.lastAct = 1;
  mem.lastTarget = 7;
  const ready = new Int32Array(2);
  const base: BrainAction = { base: () => 1, cons: () => [], gather: (c, k) => addCandidate(c, k, 7), run: () => true };
  const b: Brain = {
    period: 1,
    acts: 1,
    actions: [base, { ...base, inertia: 0.2, cooldown: 1 }],
    sense: () => true,
    yieldStep() {},
    memory: () => mem,
    readyAt: () => ready,
    jitter: 0,
    draw() {
      throw Error('unexpected draw');
    },
    cands: createCandidates(2, 0),
  };
  const off = recordDecisions();
  try {
    think(b);
    think(b);
    expect(decisionLog().map((r) => r.action)).toEqual([1, 0]);
    expect(ready[1]).toBe(3);
    think(b);
    expect(b.cands.n).toBe(2);
  } finally {
    off();
  }
});

test('campaign lookups prioritize difficulty plus style and preserve the default', () => {
  const book = { fallback: 1, style: { army: 2 }, byDifficulty: { 2: { fallback: 3, style: { army: 4 } } } };
  expect(choosePlan(book, 'army', 2)).toBe(4);
  expect(choosePlan(book, 'balanced', 2)).toBe(3);
  expect(choosePlan(book, 'army', 1)).toBe(2);
  expect(choosePlan(townPlans, 'balanced', 1.5)).toBe(townPlans.fallback);
  expect(choosePlan(townPlans, 'army', 1.5).phases[1].steps[0].key).toBe('barracks');
  expect(choosePlan(townPlans, 'turtle', 1.5).phases[1].steps[1].key).toBe('wall');
});

test('reserves reinforce only an observed stronger flank during defence', () => {
  const a = freshArmy(false);
  a.phase = PHASE.defend;
  a.front = 0;
  a.breach = -1;
  a.sides[1].pressure = a.sides[1].threat = 1;
  a.sides[0].pressure = a.sides[0].threat = 8;
  expect(mobileSupport(a, 1, 3)).toBe(true);
  expect(mobileSupport(a, 0, 3)).toBe(false);
  a.phase = PHASE.recall;
  expect(mobileSupport(a, 1, 3)).toBe(false);
});
