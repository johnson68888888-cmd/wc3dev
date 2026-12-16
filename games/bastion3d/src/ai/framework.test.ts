// The generic AI framework: scoring curves, stable ranking, staggered think slots, the fallback to the next best
// candidate, and that brain / utility know no game (so other factions and allies reuse them unchanged).

import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { FACTION_COUNT, RELATION, RELATIONS } from '../data/factions.ts';
import { type Brain, type BrainAction, due, freshMemory, think } from './brain.ts';
import { addCandidate, createCandidates, rank, scoreRow, setInput } from './utility.ts';

test('curves and weights: linear, inverse, step; weight 0 ignores the input', () => {
  const c = createCandidates(4, 1);
  const r = addCandidate(c, 0, 7);
  setInput(c, r, 0, 0.25);
  expect(scoreRow(c, r, 2, [{ in: 0, curve: 'linear', w: 1 }])).toBeCloseTo(0.5);
  expect(scoreRow(c, r, 2, [{ in: 0, curve: 'inverse', w: 1 }])).toBeCloseTo(1.5);
  expect(scoreRow(c, r, 2, [{ in: 0, curve: 'step', w: 1, at: 0.3 }])).toBe(0);
  expect(scoreRow(c, r, 2, [{ in: 0, curve: 'linear', w: 0 }])).toBe(2);
  expect(scoreRow(c, r, 1, [{ in: 0, curve: 'linear', w: 0.5 }])).toBeCloseTo(0.625);
  setInput(c, r, 0, 3);
  expect(c.input[0]).toBe(1);
});

test('rank puts the best first and keeps ties in the order they were added; a full list refuses more', () => {
  const c = createCandidates(4, 1);
  for (const s of [0.5, 0.9, 0.5, 0.9]) c.score[addCandidate(c, 0, 0)] = s;
  expect(addCandidate(c, 0, 0)).toBe(-1);
  rank(c);
  expect([...c.order]).toEqual([1, 3, 0, 2]);
});

test('think slots are staggered so brains never share a step', () => {
  const steps = [0, 1, 2].map((slot) => [...Array(20).keys()].filter((s) => due(s, 20, slot)));
  expect(steps).toEqual([[0], [19], [18]]);
});

function brain(scores: number[], runs: boolean[], acts: number): { b: Brain; ran: number[] } {
  const ran: number[] = [];
  const mem = freshMemory();
  const action: BrainAction = {
    base: () => 1,
    cons: () => [{ in: 0, curve: 'linear', w: 1 }],
    gather(c, act) {
      for (let i = 0; i < scores.length; i++) setInput(c, addCandidate(c, act, i), 0, scores[i] as number);
    },
    run(target) {
      ran.push(target);
      return runs[target] as boolean;
    },
  };
  const b: Brain = {
    period: 1,
    acts,
    sense: () => true,
    yieldStep: () => {},
    actions: [action],
    memory: () => mem,
    jitter: 0,
    draw: () => 0,
    cands: createCandidates(8, 1),
  };
  return { b, ran };
}

test('think runs the best candidate, falls back when it fails, stops after `acts` successes', () => {
  const { b, ran } = brain([0.2, 0.9, 0.6, 0.4], [true, false, true, true], 2);
  expect(think(b)).toBe(2);
  expect(ran).toEqual([1, 2, 3]);
  expect(b.memory()).toEqual({ thinks: 1, lastAct: 0, lastTarget: 3 });
});

test('relations: every faction is its own ally, the table is symmetric', () => {
  expect(RELATIONS.length).toBe(FACTION_COUNT);
  for (let a = 0; a < FACTION_COUNT; a++)
    for (let b = 0; b < FACTION_COUNT; b++) expect(RELATIONS[a]?.[b]).toBe(a === b ? RELATION.ally : RELATIONS[b]?.[a]);
});

test('brain and utility import nothing from the game, so any faction or ally can use them', () => {
  for (const f of ['brain.ts', 'utility.ts']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    const imports = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
    expect(imports.every((p) => p === './utility.ts')).toBe(true);
    expect(src).not.toMatch(/deputy|horde|zombie|FACTION\.|\bG\./i);
  }
});

test('a once brain runs each kind at most once per think and re-reads its state after each success', () => {
  const ran: string[] = [];
  let reads = 0;
  const kind = (name: string, score: number): BrainAction => ({
    base: () => score,
    cons: () => [],
    gather(c, act) {
      addCandidate(c, act, 0);
      addCandidate(c, act, 1);
    },
    run(target) {
      ran.push(`${name}${target}`);
      return true;
    },
  });
  const mem = freshMemory();
  const b: Brain = {
    period: 1,
    acts: 3,
    once: true,
    after: () => reads++,
    sense: () => true,
    yieldStep: () => {},
    actions: [kind('a', 0.9), kind('b', 0.5)],
    memory: () => mem,
    jitter: 0,
    draw: () => 0,
    cands: createCandidates(8, 1),
  };
  expect(think(b)).toBe(2);
  expect(ran).toEqual(['a0', 'b0']);
  expect(reads).toBe(2);
});
