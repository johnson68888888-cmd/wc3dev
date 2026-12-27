// Compare ordered index candidates with a complete scan for varied box sizes and grid edges.
import { expect, test } from 'vitest';
import { BoxIndex } from './box-index.ts';
import { rng } from './math.ts';

test('ordered box candidates cover exact edges and corners across bit, word and map boundaries', () => {
  const random = rng(741);
  const index = new BoxIndex(8);
  for (const n of [31, 32, 33, 128, 353, 1, 0]) {
    const span = n % 2 ? 512 : 128;
    const boxes = Float64Array.from({ length: 4 * n }, (_, k) =>
      k % 4 < 2 ? (random() - 0.5) * span * 1.25 : random() * 14,
    );
    if (n >= 32) boxes.set([8, 8, 8, 8], 31 * 4);
    index.build(n, boxes, -span / 2, span);
    for (let j = 0; j < 100; j++) probe(index, boxes, span, random, j);
  }
});

function probe(index: BoxIndex, boxes: Float64Array, span: number, random: () => number, j: number): void {
  const x = j ? (random() - 0.5) * span : 0;
  const z = j ? (random() - 0.5) * span : 0;
  const r = j === 99 ? Number.POSITIVE_INFINITY : j ? random() * 36 : 0;
  const hits = index.hits.subarray(0, index.gather(x, z, r));
  let k = 0;
  for (let i = 0; i < boxes.length / 4; i++) {
    const outside =
      Math.abs(x - boxes[i * 4]) > boxes[i * 4 + 2] + r || Math.abs(z - boxes[i * 4 + 1]) > boxes[i * 4 + 3] + r;
    if (hits[k] === i) k++;
    else if (!outside) throw Error(`Missing footprint ${i}`);
  }
  expect(k).toBe(hits.length);
}

test('rejects boxes outside either end on both axes and preserves inclusive crossings', () => {
  const b = new BoxIndex(2);
  const boxes = Float64Array.from([
    -24, 0, 2, 2, 24, 0, 2, 2, 0, -24, 2, 2, 0, 24, 2, 2, 0, 0, 13, 1, -12, 0, 4, 1, 12, 0, 4, 1,
  ]);
  b.build(7, boxes, -32, 64);
  const ids = (r: number) => Array.from(b.hits.subarray(0, b.gather(0, 0, r)));
  expect(ids(8)).toEqual([4, 5, 6]);
  expect(ids(4)).toEqual([4]);
  expect(ids(Number.POSITIVE_INFINITY)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  b.build(1, boxes, -32, 64);
  expect(ids(8)).toEqual([]);
});
