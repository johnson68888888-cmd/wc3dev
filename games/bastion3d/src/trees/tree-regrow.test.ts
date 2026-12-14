// Tree regrowth (tree-regrow.ts): felled pines leave a stump, then a sapling, then stand again; slower in snow and
// after a fire; never under buildings or units; queue, hash and save carry it.
import { beforeEach, expect, test } from 'vitest';
import { REGROW } from '../data/regrow.ts';
import { dummy, freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { simStep } from '../sim/sim.ts';
import { SR } from '../sim/sim-rng.ts';
import { CELL, cellX, cellZ, fellTree, gBlock, gClaim, gCut, TREE_FELLS, trees } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { regrowStep } from './tree-regrow.ts';

const { queue } = TREE_FELLS;
const STREAM_SEED = 12345;
const LONGEST = REGROW.stump[1] + REGROW.grow[1];

interface Seen {
  sprouted: number[];
  grown: number[];
  lost: number[];
}
/** Steps the sim `sec` s at 1 s a step, noting regrow events. */
function advance(sec: number): Seen {
  const seen: Seen = { sprouted: [], grown: [], lost: [] };
  for (let t = 0; t < sec; t++) {
    simStep(1);
    for (let i = 0; i < EV.n; i++) {
      if (EV.kind[i] !== E.treeRegrow) continue;
      (EV.v[i] > 0 ? seen.sprouted : EV.v[i] === 0 ? seen.grown : seen.lost).push(EV.id[i]);
    }
    EV.clear();
  }
  return seen;
}

/** A standing pine far from the camp. */
const pine = () => trees.find((t) => !t.dead) as (typeof trees)[number];

beforeEach(() => freshGame(true));

test('a felled pine leaves a stump, sprouts a sapling, then stands as a tree that joins the forest', () => {
  const t = pine();
  fellTree(t.c);
  const seen = advance(REGROW.stump[0] - 2);
  expect(seen.sprouted).toEqual([]);
  expect(gBlock[t.c]).toBe(CELL.free);
  const rest = advance(LONGEST);
  expect(rest.sprouted).toEqual([t.c]);
  expect(rest.grown).toEqual([t.c]);
  expect(gBlock[t.c]).toBe(CELL.tree);
  expect(trees.filter((o) => o.c === t.c)).toHaveLength(1);
  expect(gClaim[t.c]).toBe(-1);
  expect(gCut[t.c]).toBe(0);
  expect(queue).toHaveLength(0);
});

test('the sapling stage stays open ground, the tree blocks again only when full-grown', () => {
  const t = pine();
  fellTree(t.c);
  let sapling = false;
  let blockedWhileSapling = false;
  for (let s = 0; s < LONGEST + 5; s++) {
    simStep(1);
    sapling ||= queue.some((e) => e.c === t.c && e.stage === 1);
    if (queue.some((e) => e.c === t.c && e.stage === 1) && gBlock[t.c] !== CELL.free) blockedWhileSapling = true;
    EV.clear();
  }
  expect(sapling).toBe(true);
  expect(blockedWhileSapling).toBe(false);
  expect(gBlock[t.c]).toBe(CELL.tree);
});

/** Delay the first stage gets for a pine felled now, with the regrow stream at the same state. */
function stumpDelay(burnt: boolean): number {
  SR.regrow.state = STREAM_SEED;
  fellTree(pine().c, 0, burnt);
  regrowStep();
  const e = queue[queue.length - 1];
  const d = e.at - G.time;
  queue.length = 0;
  return d;
}

test('snow and fire slow the regrowth by their factors', () => {
  const base = stumpDelay(false);
  expect(base).toBeGreaterThanOrEqual(REGROW.stump[0]);
  expect(base).toBeLessThanOrEqual(REGROW.stump[1]);
  expect(stumpDelay(true)).toBeCloseTo(base * REGROW.burnt, 6);
  freshGame(true);
  G.map = { ...G.map, biome: 'snow' };
  expect(stumpDelay(false)).toBeCloseTo(base * REGROW.snow, 6);
});

test('a tree that burnt down is felled as burnt', () => {
  fellTree(pine().c, 0, true);
  expect(TREE_FELLS.fresh[0].burnt).toBe(true);
});

test('nothing regrows under a building; it grows once the ground is free again', () => {
  const t = pine();
  fellTree(t.c);
  gBlock[t.c] = CELL.building;
  advance(LONGEST + REGROW.retry);
  expect(gBlock[t.c]).toBe(CELL.building);
  gBlock[t.c] = CELL.free;
  advance(LONGEST + REGROW.retry);
  expect(gBlock[t.c]).toBe(CELL.tree);
});

test('a sapling the ground was taken from is lost and starts over as a stump', () => {
  const t = pine();
  fellTree(t.c);
  let seen: Seen = advance(REGROW.stump[1] + 1);
  expect(seen.sprouted).toEqual([t.c]);
  gBlock[t.c] = CELL.building;
  seen = advance(REGROW.grow[1] + 1);
  expect(seen.lost).toEqual([t.c]);
  expect(queue.find((e) => e.c === t.c)?.stage).toBe(0);
});

test('nothing regrows under a unit', () => {
  const t = pine();
  fellTree(t.c);
  dummy(cellX(t.c), cellZ(t.c));
  advance(LONGEST + REGROW.retry);
  expect(gBlock[t.c]).toBe(CELL.free);
  Z.n = 0;
  advance(LONGEST + REGROW.retry);
  expect(gBlock[t.c]).toBe(CELL.tree);
});

test('bare dead trees leave no stump', () => {
  const t = pine();
  t.dead = true;
  fellTree(t.c);
  expect(TREE_FELLS.fresh).toHaveLength(0);
});

test('the queue stays ordered by due time and only its head is looked at', () => {
  const ps = trees.filter((t) => !t.dead).slice(0, 6);
  for (const t of ps) {
    fellTree(t.c);
    simStep(1);
    EV.clear();
  }
  expect(queue).toHaveLength(ps.length);
  for (let i = 1; i < queue.length; i++) expect(queue[i].at).toBeGreaterThanOrEqual(queue[i - 1].at);
});

test('same seed, same regrowth; a saved game continues the same', () => {
  const run = (): string => {
    freshGame(true);
    for (const t of trees.filter((o) => !o.dead).slice(0, 4)) fellTree(t.c, 0, t.c % 2 === 0);
    advance(REGROW.stump[1]);
    return stateHash();
  };
  const a = run();
  expect(run()).toBe(a);
  const save = saveGame();
  const mid = stateHash();
  advance(LONGEST);
  const end = stateHash();
  expect(end).not.toBe(mid);
  loadGame(save);
  expect(stateHash()).toBe(mid);
  advance(LONGEST);
  expect(stateHash()).toBe(end);
});
