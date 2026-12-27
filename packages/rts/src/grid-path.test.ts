// Vitest: grid flow field (costs, open cells, no corner cutting), A* paths and nearest open cell on small maps.
import { rng } from '@wc3dev/core';
import { describe, expect, it } from 'vitest';
import { LEN8, step8 } from './grid8.ts';
import { createFlowField, createGridAStar, type FlowRules, type GridRules, nearestOpen } from './sim.ts';

/** '.' free, '#' solid, 'w' wall (solid, open to the field, costs 5), 'S' source. */
function map(rows: string[]) {
  const n = rows.length;
  const at = (c: number): string => rows[(c / n) | 0]?.[c % n] ?? '#';
  const cell = (x: number, z: number): number => z * n + x;
  const rules = {
    n,
    solid: (c: number): boolean => at(c) === '#' || at(c) === 'w',
    enter: (c: number): number => (at(c) === 'w' ? 5 : at(c) === '#' ? Number.POSITIVE_INFINITY : 1),
    open: (c: number): boolean => at(c) !== '#',
  };
  const sources = [...Array(n * n).keys()].filter((c) => at(c) === 'S');
  return { n, rules, cell, sources };
}

describe('createFlowField', () => {
  it('skips off-map tiles of a clipped footprint during a full spread and an incremental repair', () => {
    const m = map(['...', '...', '...']);
    const field = createFlowField(m.rules);
    field.readAll();
    for (const source of [0, 8]) {
      for (const tile of [-1, source, 9]) field.readCell(tile);
      field.revise();
      for (const tile of [-1, source, 9]) field.source(tile);
      field.spread();
      const ref = bellmanFord(m.rules, [source]);
      expect(field.dist).toEqual(ref.dist);
      expect(field.next).toEqual(ref.next);
    }
    field.free();
  });

  it('measures 8-way distance to the nearest source and points back along it', () => {
    const m = map(['S....', '.....', '.....', '.....', '....S']);
    const f = createFlowField(m.rules);
    f.readAll();
    f.reset();
    for (const s of m.sources) f.source(s);
    f.spread();
    expect(f.dist[m.cell(0, 0)]).toBe(0);
    expect(f.next[m.cell(0, 0)]).toBe(-1);
    expect(f.dist[m.cell(2, 0)]).toBe(2);
    expect(f.dist[m.cell(1, 1)]).toBeCloseTo(Math.SQRT2);
    expect(f.next[m.cell(3, 3)]).toBe(m.cell(4, 4));
  });

  it('charges walls, never enters solid cells and does not cut corners', () => {
    const m = map(['S#...', '.#...', '.w...', '.#...', '.#...']);
    const f = createFlowField(m.rules);
    f.readAll();
    f.reset();
    f.source(m.cell(0, 0));
    f.spread();
    expect(f.dist[m.cell(1, 0)]).toBe(Number.POSITIVE_INFINITY);
    // down 2, through the wall (5), then one step: no diagonal past the '#' corners next to the wall
    expect(f.dist[m.cell(2, 2)]).toBeCloseTo(2 + 5 + 1);
    expect(f.next[m.cell(2, 2)]).toBe(m.cell(1, 2));
    // (2, 1) cannot step diagonally onto the wall past the '#' at (1, 1): down to (2, 2) first
    expect(f.dist[m.cell(2, 1)]).toBeCloseTo(2 + 5 + 1 + 1);
  });
});

/** Relaxes every cell until nothing changes: the field Dijkstra must match (ties: nearer, then lower, predecessor). */
function bellmanFord(r: FlowRules, sources: readonly number[]): { dist: Float32Array; next: Int32Array } {
  const dist = new Float32Array(r.n * r.n).fill(Number.POSITIVE_INFINITY);
  const next = new Int32Array(r.n * r.n).fill(-1);
  for (const s of sources) dist[s] = 0;
  let changed = true;
  while (changed) {
    changed = false;
    for (let c = 0; c < dist.length; c++) changed = relaxFrom(r, c, dist, next) || changed;
  }
  return { dist, next };
}

function relaxFrom(r: FlowRules, c: number, dist: Float32Array, next: Int32Array): boolean {
  if (dist[c] === Number.POSITIVE_INFINITY || r.enter(c) === Number.POSITIVE_INFINITY) return false;
  let changed = false;
  for (let k = 0; k < 8; k++) {
    const nc = step8(r, c % r.n, (c / r.n) | 0, k);
    if (nc < 0 || !r.open(nc)) continue;
    const nd = Math.fround(dist[c] + LEN8[k] * r.enter(c));
    const near = dist[c] < dist[next[nc]] || (dist[c] === dist[next[nc]] && c < next[nc]);
    if (nd > dist[nc] || (nd === dist[nc] && !near)) continue;
    dist[nc] = nd;
    next[nc] = c;
    changed = true;
  }
  return changed;
}

it('createFlowField matches relaxation to a fixed point, ties and steep wall costs included', () => {
  const r = rng(11);
  const rows = Array.from({ length: 24 }, () =>
    Array.from({ length: 24 }, () => (r() < 0.15 ? '#' : r() < 0.1 ? 'w' : r() < 0.01 ? 'S' : '.')).join(''),
  );
  const m = map(rows);
  // walls cost up to 90: keys land far ahead of the bucket being drained
  const cost = (c: number): number => (m.rules.enter(c) === 5 ? 5 + (c % 7) * 14.3 : m.rules.enter(c));
  const rules = { ...m.rules, enter: cost };
  const f = createFlowField(rules);
  f.readAll();
  f.reset();
  for (const s of m.sources) f.source(s);
  f.spread();
  const ref = bellmanFord(rules, m.sources);
  expect(m.sources.length).toBeGreaterThan(1);
  expect(f.dist).toEqual(ref.dist);
  expect(f.next).toEqual(ref.next);
});

it('repairs changed costs, blocked corners and disappearing or repeated sources against the fixed point', () => {
  const rows = ['.....', '.w...', '..#..', '.w#w.', '.....'];
  const { rules } = map(rows);
  const f = createFlowField(rules);
  const check = (...sources: number[]): void => {
    f.revise();
    for (const c of sources) f.source(c);
    f.spread();
    const ref = bellmanFord(rules, sources);
    expect(f.dist).toEqual(ref.dist);
    expect(f.next).toEqual(ref.next);
  };
  f.readAll();
  check(0, 24);
  rows[1] = '..#..';
  f.readCell(6);
  f.readCell(7);
  check(24, 0, 24);
  rows[2] = '..w..';
  f.readCell(12);
  check(14);
  check();
  check(20);
  rows.fill('.....');
  f.readAll();
  check(0, 4);
  f.free();
});

describe('createGridAStar', () => {
  const m = map(['.....', '.###.', '...#.', '.#.#.', '.#...']);
  const g: GridRules = { n: m.n, solid: m.rules.solid };

  it('finds a path around obstacles, starting after s and ending at t', () => {
    const a = createGridAStar(g);
    expect(a.search(m.cell(0, 4), m.cell(2, 3), 1000)).toBe(true);
    const path = a.cells(m.cell(0, 4), m.cell(2, 3), []);
    expect(path.at(-1)).toBe(m.cell(2, 3));
    expect(path).not.toContain(m.cell(0, 4));
    expect(path.every((c) => !g.solid(c))).toBe(true);
    // up the left side, along row 2, then down: the diagonal from (1, 2) would cut past the '#' at (1, 3)
    expect(path).toEqual([m.cell(0, 3), m.cell(0, 2), m.cell(1, 2), m.cell(2, 2), m.cell(2, 3)]);
  });

  it('fails when the target is walled off or out of iterations', () => {
    const shut = map(['..#..', '..#..', '###..', '.....', '.....']);
    const a = createGridAStar({ n: shut.n, solid: shut.rules.solid });
    expect(a.search(shut.cell(0, 0), shut.cell(4, 4), 1000)).toBe(false);
    expect(createGridAStar(g).search(m.cell(0, 4), m.cell(4, 4), 3)).toBe(false);
  });

  it('counts each cell once against maxIter, however often it was queued', () => {
    // a long wall: the open side fills the heap with entries that later improve, each queued several times
    const rows = Array.from({ length: 30 }, (_, z) => (z === 15 ? `${'#'.repeat(29)}.` : '.'.repeat(30)));
    const w = map(rows);
    const free = rows.join('').replaceAll('#', '').length;
    const a = createGridAStar({ n: w.n, solid: w.rules.solid });
    expect(a.search(w.cell(0, 0), w.cell(0, 29), free)).toBe(true);
  });

  it('nearestOpen finds the closest free cell, not the first on its ring', () => {
    expect(nearestOpen(g, m.cell(2, 1), 3)).toBe(m.cell(2, 0));
    // (0, 0) is first on ring 2 around (2, 2) but (2, 0) is straight up, nearer; ring 1 is all solid
    const ring = map(['.....', '.###.', '.###.', '.###.', '.....']);
    expect(nearestOpen({ n: 5, solid: ring.rules.solid }, ring.cell(2, 2), 3)).toBe(ring.cell(2, 0));
    expect(nearestOpen({ n: 3, solid: () => true }, 4, 2)).toBe(-1);
  });
});
