// Adjoining blocks must both include the relief of their shared edge.
import { expect, it } from 'vitest';
import { BLOCK, tileBounds } from './tile-visibility.ts';

it('keeps all four owners of a shared peak and both far edges of a nonuniform grid', () => {
  const side = BLOCK + 4;
  const xyz = new Float32Array(side * side * 3);
  for (let j = 0; j < side; j++) {
    for (let i = 0; i < side; i++) {
      xyz.set([i * i, i === BLOCK && j === BLOCK ? 77 : 0, 2 * j - 4], (j * side + i) * 3);
    }
  }
  xyz[xyz.length - 2] = -3;
  const boxes = tileBounds(xyz, side);
  expect(boxes).toHaveLength(32);
  for (let i = 0; i < 4; i++) expect(boxes[i * 8 + 5]).toBe(77);
  expect(Array.from(boxes.slice(24))).toEqual([
    BLOCK ** 2,
    -3,
    2 * BLOCK - 4,
    0,
    (side - 1) ** 2,
    77,
    2 * (side - 1) - 4,
    0,
  ]);
});

it('makes no empty tiles on whole blocks', () => {
  for (const side of [2, BLOCK + 1, 2 * BLOCK + 1]) {
    const xyz = new Float32Array(side * side * 3);
    expect(tileBounds(xyz, side)).toHaveLength(side === 2 * BLOCK + 1 ? 32 : 8);
  }
});
