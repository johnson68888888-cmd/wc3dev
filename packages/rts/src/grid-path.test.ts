// Vitest: grid flow field (costs, open cells, no corner cutting), A* paths and nearest open cell on small maps.
import { describe, expect, it } from 'vitest';
import { createFlowField, createGridAStar, type GridRules, nearestOpen } from './sim.ts';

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
  it('measures 8-way distance to the nearest source and points back along it', () => {
    const m = map(['S....', '.....', '.....', '.....', '....S']);
    const f = createFlowField(m.rules);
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

  it('nearestOpen finds the closest free cell by rings', () => {
    expect(nearestOpen(g, m.cell(2, 1), 3)).toBe(m.cell(1, 0));
    expect(nearestOpen({ n: 3, solid: () => true }, 4, 2)).toBe(-1);
  });
});
