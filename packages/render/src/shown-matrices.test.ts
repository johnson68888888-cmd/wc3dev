// The scene's matrix pass skips hidden subtrees and catches up when they are shown.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { skipHiddenMatrices } from './shown-matrices.ts';

function tree() {
  const root = new THREE.Scene();
  const pool = new THREE.Group();
  const rig = new THREE.Object3D();
  const socket = new THREE.Object3D();
  root.add(pool.add(rig.add(socket)));
  socket.position.x = 1;
  skipHiddenMatrices(root);
  return { root, pool, rig, socket };
}
const worldX = (o: THREE.Object3D): number => o.matrixWorld.elements[12];

describe('skipHiddenMatrices', () => {
  it('gives shown objects the same world matrices as three', () => {
    const { root, pool, rig, socket } = tree();
    root.position.x = 100;
    pool.position.x = 10;
    rig.rotation.y = Math.PI;
    root.updateMatrixWorld();
    expect(worldX(socket)).toBeCloseTo(109);
  });

  it('leaves a hidden subtree alone, then places it in the first pass after it is shown', () => {
    const { root, rig, socket } = tree();
    root.updateMatrixWorld();
    rig.visible = false;
    rig.position.x = 5;
    root.updateMatrixWorld();
    expect(worldX(socket)).toBe(1);
    rig.visible = true;
    root.updateMatrixWorld();
    expect(worldX(socket)).toBe(6);
  });

  it('catches up hand-placed objects whose parent moved while they were hidden', () => {
    const { root, pool, rig, socket } = tree();
    for (const o of [root, pool, rig, socket]) o.updateMatrix();
    for (const o of [root, pool, rig, socket]) o.matrixAutoUpdate = false;
    root.updateMatrixWorld(true);
    rig.visible = false;
    pool.position.x = 7;
    pool.updateMatrix();
    root.updateMatrixWorld();
    rig.visible = true;
    root.updateMatrixWorld();
    expect(worldX(socket)).toBe(8);
  });

  it('keeps the own pass of skinned meshes', () => {
    const { root, rig } = tree();
    const skin = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    rig.add(skin);
    rig.position.x = 3;
    root.updateMatrixWorld();
    expect(skin.bindMatrixInverse.elements[12]).toBeCloseTo(-3);
  });
});
