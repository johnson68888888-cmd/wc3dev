// Tests: hasher is stable and sensitive to every input.
import { expect, it } from 'vitest';
import { createHasher } from './hash.ts';

it('same input, same hash; any change, different hash', () => {
  const h = (a: number, s: string, arr: number[]) => createHasher().num(a).str(s).arr(Float32Array.from(arr)).hex();
  expect(h(1, 'a', [1, 2])).toBe(h(1, 'a', [1, 2]));
  expect(h(1, 'a', [1, 2])).not.toBe(h(1, 'a', [1, 3]));
  expect(h(1, 'a', [1, 2])).not.toBe(h(2, 'a', [1, 2]));
  expect(h(1, 'a', [1, 2])).toMatch(/^[0-9a-f]{8}$/);
});
