// Runtime tree felling (grid.ts fellTree): the cell frees, the flow field and layout refresh, one event, once.
import { beforeAll, beforeEach, expect, test } from 'vitest';
import { DEFAULT_MAP } from '../data/map.ts';
import { E, EV } from '../sim/events.ts';
import { CELL, FLOW, fellTree, gBlock, LAYOUT, trees } from '../world/grid.ts';
import { genMap } from '../world/map-gen.ts';

beforeAll(() => genMap(DEFAULT_MAP));
beforeEach(() => EV.clear());

test('felling a tree frees its cell, drops it from the forest, dirties the flow field and emits treeFelled', () => {
  const t = trees[trees.length >> 1];
  const before = trees.length;
  const ver = LAYOUT.ver;
  FLOW.dirty = false;
  fellTree(t.c);
  expect(gBlock[t.c]).toBe(CELL.free);
  expect(trees.length).toBe(before - 1);
  expect(trees.some((o) => o.c === t.c)).toBe(false);
  expect(LAYOUT.ver).toBe(ver + 1);
  expect(FLOW.dirty).toBe(true);
  expect(EV.n).toBe(1);
  expect(EV.kind[0]).toBe(E.treeFelled);
  expect(EV.id[0]).toBe(t.c);
});

test('felling the same cell again, or a cell without a tree, changes nothing', () => {
  const t = trees[0];
  fellTree(t.c);
  EV.clear();
  const ver = LAYOUT.ver;
  const n = trees.length;
  FLOW.dirty = false;
  fellTree(t.c);
  fellTree(-1);
  expect(EV.n).toBe(0);
  expect(LAYOUT.ver).toBe(ver);
  expect(trees.length).toBe(n);
  expect(FLOW.dirty).toBe(false);
});
