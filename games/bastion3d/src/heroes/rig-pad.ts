// Pads the skinned GLB rigs to one joint count, so that they share their pipelines.
import type * as THREE from 'three/webgpu';
import { RIG_JOINTS } from '../data/hero-glb.ts';

/** Repeats the root joint up to RIG_JOINTS: the count is in the shader, so rigs of one size share pipelines. */
export function padRig(root: THREE.Object3D): void {
  root.traverse((o) => {
    const s = (o as THREE.SkinnedMesh).skeleton;
    if (!s) return;
    if (s.bones.length < RIG_JOINTS) s.boneInverses = s.boneInverses.slice();
    while (s.bones.length < RIG_JOINTS) s.boneInverses[s.bones.push(s.bones[0]) - 1] = s.boneInverses[0];
    s.init();
  });
}
