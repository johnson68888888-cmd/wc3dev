// Pads the skinned GLB rigs to one joint count, so that they share their pipelines.
import { sharePalettes } from '@wc3dev/render';
import type * as THREE from 'three/webgpu';
import { RIG_JOINTS } from '../data/hero-glb.ts';

/** Repeats the root joint up to RIG_JOINTS: the count is in the shader, so rigs of one size share pipelines. */
export function padRig(root: THREE.Object3D): void {
  sharePalettes(root, RIG_JOINTS);
}
