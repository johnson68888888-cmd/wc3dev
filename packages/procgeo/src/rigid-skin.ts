// Rigid skinning: merges a jointed rig's meshes into one skinned mesh per material (each vertex follows one joint).
import * as THREE from 'three/webgpu';
import { bakeMeshes } from './bake.ts';

/** Index of the nearest ancestor of `o` (itself included) that owns a bone. */
function ownerOf(o: THREE.Object3D, boneOf: ReadonlyMap<THREE.Object3D, number>): number {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) {
    const i = boneOf.get(p);
    if (i !== undefined) return i;
  }
  return 0;
}

/** Binds every vertex of `g` to bone `bone` (weight 1). */
function bound(g: THREE.BufferGeometry, bone: number): THREE.BufferGeometry {
  const n = g.getAttribute('position').count;
  const idx = new Uint16Array(n * 4);
  const w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    idx[i * 4] = bone;
    w[i * 4] = 1;
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
  return g;
}

function skinned(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.SkinnedMesh {
  const m = new THREE.SkinnedMesh(geo, mat);
  // the pose moves parts far from the bind-pose bounds; one model, so culling it as a whole gains little
  m.frustumCulled = false;
  return m;
}

/**
 * Replaces the visible plain meshes under `root` with one SkinnedMesh per (material, castShadow, receiveShadow).
 * Each mesh's vertices are bound rigidly to its nearest ancestor in `joints` (else `root`); animate the joints as
 * before. Call once, in the rest pose. Materials that read `positionGeometry` see `root`-space bind-pose positions.
 */
export function bakeRigid(root: THREE.Object3D, joints: ReadonlySet<THREE.Object3D>): THREE.SkinnedMesh[] {
  const bones: THREE.Bone[] = [];
  const boneOf = new Map<THREE.Object3D, number>();
  for (const o of [root, ...joints]) {
    boneOf.set(o, bones.length);
    bones.push(new THREE.Bone());
    o.add(bones[bones.length - 1]);
  }
  const bind = (m: THREE.Mesh, g: THREE.BufferGeometry) => bound(g, ownerOf(m.parent as THREE.Object3D, boneOf));
  const out = bakeMeshes(root, new Set(), bind, skinned);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  for (const m of out) m.bind(skeleton);
  return out;
}
