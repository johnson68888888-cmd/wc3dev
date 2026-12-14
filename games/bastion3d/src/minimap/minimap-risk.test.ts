// Vitest: minimap risk layer picks the flammable cells in the ember cone downwind of burning cells (synthetic grid).
import { describe, expect, it } from 'vitest';
import { FIRE_EMBER } from '../data/fire.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { MINIMAP_FIRE } from '../data/minimap-fire.ts';
import { allocGrid, CELL, gBlock, gFire, gFireWords, N } from '../world/grid.ts';
import { coneOffsets, downwindCells, emberSource, flammableCell, type RiskList, windBucket } from './minimap-risk.ts';

const n = 40;
const BUCKETS = MINIMAP_FIRE.risk.buckets;
const east = 0;
const north = BUCKETS / 4;

function run(
  fire: Uint8Array,
  bucket: number,
  flammable: (c: number) => boolean = () => true,
  seen: (c: number) => boolean = () => true,
): Set<number> {
  const out: RiskList = { cells: new Int32Array(0), n: 0 };
  downwindCells(fire, new Uint32Array(fire.buffer), n, bucket, seen, flammable, new Uint8Array(n * n), out);
  const cells = Array.from(out.cells.slice(0, out.n));
  expect(new Set(cells).size).toBe(cells.length);
  return new Set(cells);
}

const at = (x: number, z: number): number => z * n + x;
const lit = (...cells: number[]): Uint8Array => {
  const f = new Uint8Array(n * n);
  for (const c of cells) f[c] = 3;
  return f;
};

describe('minimap risk cone', () => {
  it('marks cells downwind within reach and none upwind or beside', () => {
    const got = run(lit(at(20, 20)), east);
    expect(got.has(at(20 + FIRE_EMBER.reach, 20))).toBe(true);
    expect(got.has(at(21, 20))).toBe(true);
    expect(got.has(at(20 + FIRE_EMBER.reach + 2, 20))).toBe(false);
    expect(got.has(at(19, 20))).toBe(false);
    expect(got.has(at(20, 24))).toBe(false);
    expect(got.has(at(20, 16))).toBe(false);
    for (const c of got) expect(c % n).toBeGreaterThan(20);
  });

  it('turns with the wind bucket', () => {
    const got = run(lit(at(20, 20)), north);
    expect(got.has(at(20, 20 + FIRE_EMBER.reach))).toBe(true);
    expect(got.has(at(20 + 5, 20))).toBe(false);
  });

  it('skips non-flammable, burning and out-of-sight sources, and keeps inside the grid', () => {
    const only = at(25, 20);
    expect(run(lit(at(20, 20)), east, (c) => c === only)).toEqual(new Set([only]));
    expect(run(lit(at(20, 20), only), east, (c) => c === only).size).toBe(0);
    expect(
      run(
        lit(at(20, 20)),
        east,
        () => true,
        () => false,
      ).size,
    ).toBe(0);
    for (const c of run(lit(at(n - 1, n - 1), at(0, 0)), east)) expect(c).toBeLessThan(n * n);
  });

  it('lists a cell once when several fires reach it', () => {
    const got = run(lit(at(20, 20), at(21, 20), at(20, 21)), east);
    expect(got.size).toBeGreaterThan(coneOffsets(east).length / 2);
  });

  it('quantises the wind direction into buckets', () => {
    expect(windBucket(0)).toBe(0);
    expect(windBucket(-0.01)).toBe(0);
    expect(windBucket(Math.PI / 2)).toBe(BUCKETS / 4);
    expect(windBucket(-Math.PI / 2)).toBe((BUCKETS * 3) / 4);
  });
});

describe('minimap risk sources', () => {
  it('only burning trees throw embers: ground, flare and building fires give no risk cells', () => {
    allocGrid({ ...DEFAULT_MAP, fog: 'off' });
    const at2 = (x: number, z: number): number => z * N + x;
    const src = at2(20, 20);
    const tree = at2(20 + FIRE_EMBER.min + 1, 20);
    const out: RiskList = { cells: new Int32Array(0), n: 0 };
    const risk = (): Set<number> => {
      downwindCells(gFire, gFireWords, N, east, emberSource, flammableCell, new Uint8Array(N * N), out);
      return new Set(out.cells.slice(0, out.n));
    };
    gFire[src] = 3;
    gBlock[tree] = CELL.tree;
    gBlock[at2(20 + FIRE_EMBER.min + 2, 20)] = CELL.building;
    expect(risk().size).toBe(0);
    gBlock[src] = CELL.building;
    expect(risk().size).toBe(0);
    gBlock[src] = CELL.tree;
    expect(risk()).toEqual(new Set([tree]));
  });
});
