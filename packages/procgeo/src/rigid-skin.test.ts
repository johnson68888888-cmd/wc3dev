// bakeRigid: one skinned mesh per material, each part follows its joint, the rest pose is unchanged.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { bakeRigid } from './rigid-skin.ts';

const box = new THREE.BoxGeometry();
const red = new THREE.MeshBasicMaterial();
const blue = new THREE.MeshBasicMaterial();

/** root > [red box at x 0, elbow at x 2 > [red box at x 3, blue box at x 3]] */
function arm(): { root: THREE.Group; elbow: THREE.Group } {
  const root = new THREE.Group();
  const elbow = new THREE.Group();
  elbow.position.x = 2;
  const a = new THREE.Mesh(box, red);
  const b = new THREE.Mesh(box, red);
  const c = new THREE.Mesh(box, blue);
  b.position.x = 1;
  c.position.x = 1;
  elbow.add(b, c);
  root.add(a, elbow);
  return { root, elbow };
}

/** World-space bounds of the skinned vertices in the current pose. */
function skinnedBox(m: THREE.SkinnedMesh): THREE.Box3 {
  m.updateMatrixWorld(true);
  m.skeleton.update();
  const out = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < m.geometry.getAttribute('position').count; i++) {
    out.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld));
  }
  return out;
}

describe('bakeRigid', () => {
  it('merges per material and keeps the rest pose', () => {
    const { root, elbow } = arm();
    const out = bakeRigid(root, new Set([elbow]));
    expect(out).toHaveLength(2);
    expect(root.getObjectsByProperty('type', 'Mesh')).toHaveLength(0);
    const reds = out.find((m) => m.material === red) as THREE.SkinnedMesh;
    expect(skinnedBox(reds).max.x).toBeCloseTo(3.5);
  });

  it('moves each part with its joint', () => {
    const { root, elbow } = arm();
    const reds = bakeRigid(root, new Set([elbow])).find((m) => m.material === red) as THREE.SkinnedMesh;
    elbow.position.y = 10;
    root.position.z = 5;
    root.updateMatrixWorld(true);
    const b = skinnedBox(reds);
    expect(b.max.y).toBeCloseTo(10.5);
    expect(b.min.y).toBeCloseTo(-0.5);
    expect(b.max.z).toBeCloseTo(5.5);
  });
});
