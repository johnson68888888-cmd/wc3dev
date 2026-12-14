// Crowded flames share their pool light; a lone flame or far-apart ones keep all of it.
import { expect, test } from 'vitest';
import { crowdShares } from './flame-crowd.ts';

const at = (...p: number[]): Float64Array => {
  const out = new Float64Array(p.length * 1.5);
  for (let i = 0; i < p.length / 2; i++) {
    out[i * 3] = p[i * 2];
    out[i * 3 + 2] = p[i * 2 + 1];
  }
  return out;
};

test('a lone flame and far-apart ones keep full strength', () => {
  expect([...crowdShares(at(0, 0), 3, 1, () => 10)]).toEqual([1]);
  expect([...crowdShares(at(0, 0, 30, 0), 3, 2, () => 10)]).toEqual([1, 1]);
});

test('ten flames on one spot share it: together they glow like one', () => {
  const s = crowdShares(at(...Array.from({ length: 20 }, () => 0)), 3, 10, () => 10);
  expect(s.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
});

test('the share grows with the distance to the neighbour', () => {
  const near = crowdShares(at(0, 0, 2, 0), 3, 2, () => 10)[0];
  const far = crowdShares(at(0, 0, 8, 0), 3, 2, () => 10)[0];
  expect(near).toBeLessThan(far);
  expect(far).toBeLessThan(1);
});
