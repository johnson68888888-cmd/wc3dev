// Runtime tree felling (grid.ts fellTree): the cell frees, the flow field and layout refresh, one event, once.
import { yawMatrix } from '@wc3dev/render';
import { beforeAll, beforeEach, expect, test } from 'vitest';
import { DEFAULT_MAP } from './data/map.ts';
import { E, EV } from './events.ts';
import { CELL, FLOW, fellTree, gBlock, LAYOUT, trees } from './grid.ts';
import { genMap } from './map-gen.ts';
import { pineDrawn, pineStanding } from './pine-scale.ts';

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

test('the pine standing record takes variant and drawn scale (not t.s) from pineStanding, as the instance matrix does', () => {
  const k = [1.107, 1];
  const list = [{ s: 0.9 }, { s: 1.2 }, { s: 1.05 }, { s: 0.8 }];
  const d = pineDrawn(list, k);
  expect(new Set(d.variants)).toEqual(new Set([0, 1]));
  list.forEach((t, j) => {
    const st = pineStanding(d, j);
    expect(st.kind).toBe(d.variants[j]);
    expect(st.s).toBeCloseTo(t.s * k[st.kind], 12);
    const m = new Float32Array(16);
    yawMatrix(m, 0, 0, 0, 0, 0, st.s);
    expect(m[5]).toBeCloseTo(st.s, 5);
  });
  expect(pineStanding(d, 0).s).not.toBeCloseTo(list[0].s, 3);
});
