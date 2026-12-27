// Ownership rings: the dashed mesh keeps exactly alternate sectors of the same solid ring.
import { expect, test } from 'vitest';
import { distantRing, selectionRing } from './selection-ring.ts';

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

test('the distant ring covers a full turn with the same inner and outer radii and winding', () => {
  const near = selectionRing(false);
  const index = distantRing();
  const p = near.attributes.position;
  expect(index.count).toBeLessThan(near.index?.count ?? 0);
  let length = 0;
  for (let i = 0; i < index.count; i += 6) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const d = index.getX(i + 2);
    expect(a).toBe(length);
    expect(b - a).toBe(p.count / 2);
    expect(d - a).toBeGreaterThan(0);
    expect([index.getX(i + 3), index.getX(i + 4), index.getX(i + 5)]).toEqual([b, b + d - a, d]);
    length = d;
  }
  expect(length).toBe(p.count / 2 - 1);
  near.dispose();
});

test('deputy dashes still cover every other sector at strategic distance', () => {
  const near = selectionRing(true);
  const far = distantRing(true);
  const solid = distantRing();
  expect(far.count).toBeLessThan(near.index?.count ?? 0);
  expect(far.count * 2).toBe(solid.count);
  expect(Array.from(far.array)).toEqual(Array.from(solid.array).filter((_, i) => i % 12 < 6));
  near.dispose();
});
