// The visual seam recess cannot move the middle rock face or squeeze the width of the model.
import { Box3, BoxGeometry, Group, Mesh } from 'three/webgpu';
import { expect, test } from 'vitest';
import { cliffEndRecess, recessCliffEnds } from './cliff-seam.ts';

test('only the ends recede, symmetrically and smoothly', () => {
  expect(cliffEndRecess(0.5)).toBe(0);
  expect(cliffEndRecess(0.8)).toBeGreaterThan(0);
  expect(cliffEndRecess(-0.8)).toBe(cliffEndRecess(0.8));
  expect(cliffEndRecess(1)).toBe(1.2);
});

test('recessing the asset preserves its source bounds and does not mutate shared geometry', () => {
  const base = new BoxGeometry(2, 4, 8, 1, 1, 4);
  const mesh = new Mesh(base);
  const root = new Group().add(mesh);
  const bounds = new Box3().setFromObject(root);
  const before = base.getAttribute('position').array.slice();
  recessCliffEnds(root, bounds);
  const after = mesh.geometry.getAttribute('position');
  expect(base.getAttribute('position').array).toEqual(before);
  expect(bounds.min.x).toBe(-1);
  for (let i = 0; i < after.count; i++) {
    const recess = cliffEndRecess(after.getZ(i) / 4);
    expect(after.getY(i)).toBeCloseTo(before[3 * i + 1] - 4 * 0.6 * recess);
    expect(after.getZ(i)).toBeCloseTo(before[3 * i + 2]);
    expect(after.getX(i)).toBeCloseTo(before[3 * i] + 2 * recess);
  }
});
