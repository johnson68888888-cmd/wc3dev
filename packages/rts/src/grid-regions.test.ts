// Vitest: region labels of non-solid cells (diagonal gaps do not connect, relabel after edits), nearestOpen filter,
// patches.
import { expect, it } from 'vitest';
import { createGridRegions, labelPatches } from './grid-regions.ts';
import { nearestOpen } from './grid8.ts';

/** '.' free, '#' solid; cell(x, z) = z * n + x. */
function grid(rows: string[]) {
  const n = rows.length;
  const block = Uint8Array.from(rows.join(''), (ch) => (ch === '#' ? 1 : 0));
  return { n, block, solid: (c: number): boolean => block[c] !== 0, cell: (x: number, z: number) => z * n + x };
}

it('labels 4-connected free cells; a diagonal gap between solid corners does not connect', () => {
  const g = grid(['..#..', '..#..', '##...', '.#...', '#....']);
  const r = createGridRegions(g);
  r.update();
  expect(r.id[g.cell(2, 0)]).toBe(-1);
  expect(r.id[g.cell(0, 0)]).toBe(r.id[g.cell(1, 1)]);
  expect(r.id[g.cell(0, 0)]).not.toBe(r.id[g.cell(4, 4)]);
  // (0, 3) is shut in: its diagonal step to (1, 4) passes two solid corners
  expect(r.id[g.cell(0, 3)]).not.toBe(r.id[g.cell(4, 4)]);
  expect(new Set(r.id).size).toBe(4); // three regions and solid
});

it('relabels after an edit and nearestOpen can keep to one region', () => {
  const g = grid(['.#...', '.#...', '.#...', '.#...', '.#...']);
  const r = createGridRegions(g);
  r.update();
  const left = r.id[g.cell(0, 2)];
  expect(r.id[g.cell(2, 2)]).not.toBe(left);
  // ties go row by row; the filter skips the right side of the wall
  expect(nearestOpen(g, g.cell(1, 2), 2)).toBe(g.cell(0, 2));
  expect(nearestOpen(g, g.cell(2, 2), 2, (c) => r.id[c] === left)).toBe(g.cell(0, 2));
  expect(nearestOpen(g, g.cell(4, 2), 2, (c) => r.id[c] === left)).toBe(-1);
  g.block[g.cell(1, 4)] = 0;
  r.update();
  expect(r.id[g.cell(2, 2)]).toBe(r.id[g.cell(0, 2)]);
});

it('labels 4-connected patches of equal keys and counts them, skipping negative keys', () => {
  // 0 0 1
  // 1 0 1
  // 1 -1 0
  const keys = [0, 0, 1, 1, 0, 1, 1, -1, 0];
  const { id, size } = labelPatches(3, (c) => keys[c]);
  expect([...id]).toEqual([0, 0, 1, 2, 0, 1, 2, -1, 3]);
  expect(size).toEqual([3, 2, 2, 1]);
});
