// Verify the cliff lip and foot track the same profile instead of stretching one block over the slope.
import { Box3, BoxGeometry, Group, Mesh } from 'three/webgpu';
import { expect, test } from 'vitest';
import { cliffEndRecess, cliffProfileZ, fitCliffSurface } from './cliff-seam.ts';

const FACE = { x: 0, y: -0.12, z: 0, depth: 0.92, rise: 2.52, width: 6.85, profile: [{ foot: 0.5, lip: -0.5 }] };

test('shell front follows the generated toe, face and lip with the same overlap', () => {
  expect(cliffProfileZ(FACE.profile[0].foot, FACE.profile[0].lip, 0)).toBeCloseTo(0.62);
  expect(cliffProfileZ(FACE.profile[0].foot, FACE.profile[0].lip, 0.5)).toBeCloseTo(0.12);
  expect(cliffProfileZ(FACE.profile[0].foot, FACE.profile[0].lip, 1)).toBeCloseTo(-0.38);
  expect(cliffEndRecess(-0.8)).toBe(cliffEndRecess(0.8));
  expect(cliffEndRecess(0)).toBe(0);
});

test('central shell vertices reach the true front profile without changing source geometry', () => {
  const base = new BoxGeometry(2, 4, 8, 1, 1, 4);
  const mesh = new Mesh(base);
  const root = new Group().add(mesh);
  const bounds = new Box3().setFromObject(root);
  const before = base.getAttribute('position').array.slice();
  fitCliffSurface(root, bounds, FACE);
  const after = mesh.geometry.getAttribute('position');
  expect(base.getAttribute('position').array).toEqual(before);
  for (let i = 0; i < after.count; i++) {
    expect(after.getZ(i)).toBeCloseTo(before[3 * i + 2]);
    if (before[3 * i] === -1 && Math.abs(after.getZ(i)) < 0.01) {
      const height = (after.getY(i) - bounds.min.y) / 4;
      expect((-after.getX(i) * FACE.depth) / 2).toBeCloseTo(
        cliffProfileZ(FACE.profile[0].foot, FACE.profile[0].lip, height) + FACE.depth * 0.25,
      );
    }
  }
});
