// Ownership rings: the dashed mesh keeps exactly alternate sectors of the same solid ring.
import { expect, test } from 'vitest';
import { selectionRing } from './selection-ring.ts';

test('AI selection omits alternate pairs of triangles, with no change to radius or height', () => {
  const solid = selectionRing(false);
  const dashed = selectionRing(true);
  expect(dashed.attributes.position.array).toEqual(solid.attributes.position.array);
  const indices = Array.from(solid.index?.array ?? []);
  expect(indices.length).toBeGreaterThan(0);
  expect(Array.from(dashed.index?.array ?? [])).toEqual(indices.filter((_, i) => i % 12 < 6));
  solid.dispose();
  dashed.dispose();
});
