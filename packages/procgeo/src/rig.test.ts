// Vitest: rig helpers place meshes on their parent; spikes point along their direction, cones stand or hang.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { add, cone, joint, spike } from './rig.ts';

const mat = new THREE.MeshBasicMaterial();
/** World-space bounds of a mesh under its parents. */
function worldBox(m: THREE.Mesh): THREE.Box3 {
  m.updateWorldMatrix(true, false);
  return new THREE.Box3().setFromObject(m);
}

describe('rig', () => {
  it('add places, turns and scales a shadow-casting mesh on its parent', () => {
    const parent = joint(null, [0, 1, 0], 'YXZ');
    const m = add(parent, new THREE.BoxGeometry(1, 1, 1), mat, [2, 0, 0], [0, Math.PI / 2, 0], [1, 2, 3], false);
    expect(parent.rotation.order).toBe('YXZ');
    expect(m.parent).toBe(parent);
    expect([m.castShadow, m.receiveShadow]).toEqual([false, true]);
    const box = worldBox(m);
    // turned a quarter about y: depth 3 now lies along x
    expect(box.min.x).toBeCloseTo(0.5);
    expect(box.max.y).toBeCloseTo(2);
  });

  it('a straight spike reaches len along its direction from its base', () => {
    const root = joint(null);
    const box = worldBox(spike(root, [1, 0, 0], new THREE.Vector3(3, 0, 0), 2, 0.2, mat, 0));
    expect(box.max.x).toBeCloseTo(3, 1);
    expect(box.min.x).toBeGreaterThan(0.7);
    expect(Math.max(-box.min.y, box.max.y)).toBeLessThan(0.3);
  });

  it('a cone stands on its base, or hangs from it when down', () => {
    const root = joint(null);
    const up = worldBox(cone(root, [0, 1, 0], 2, 0.5, mat));
    const down = worldBox(cone(root, [0, 1, 0], 2, 0.5, mat, true));
    expect([up.min.y, up.max.y]).toEqual([expect.closeTo(1), expect.closeTo(3)]);
    expect([down.min.y, down.max.y]).toEqual([expect.closeTo(-1), expect.closeTo(1)]);
  });
});
