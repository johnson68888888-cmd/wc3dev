// branchGeos: one tube per branch down to maxDepth, null tubes skipped, same seed → same tree.
import { rng } from '@wc3dev/core';
import { describe, expect, it } from 'vitest';
import { type BranchShape, branchGeos } from './branches.ts';

const shape = (skipDepth = -1): BranchShape => ({
  segs: 3,
  bend: [0.5, 0.2],
  maxDepth: 2,
  children: () => 2,
  at: [0.5, 0.9],
  spread: [1.5, 0.5],
  shorten: () => 0.6,
  taper: 0.7,
  childRad: () => 0.6,
  tube: (d) => (d === skipDepth ? null : { tub: 6, rad: 5 }),
});

const grow = (s: BranchShape, seed = 1) => branchGeos(rng(seed), s, [0, 0, 0], [0, 1, 0], 4, 0.3);

describe('branchGeos', () => {
  it('grows 1 + 2 + 4 branches for two children, two levels deep', () => {
    expect(grow(shape())).toHaveLength(7);
  });

  it('skips the tubes whose depth gets no options', () => {
    expect(grow(shape(2))).toHaveLength(3);
  });

  it('is reproducible from the seed and differs between seeds', () => {
    const pos = (seed: number) => Array.from(grow(shape(), seed)[6].getAttribute('position').array.slice(0, 9));
    expect(pos(5)).toEqual(pos(5));
    expect(pos(5)).not.toEqual(pos(6));
  });

  it('the trunk rises from the base', () => {
    const g = grow(shape())[0];
    g.computeBoundingBox();
    expect(g.boundingBox?.max.y).toBeGreaterThan(2);
  });
});
