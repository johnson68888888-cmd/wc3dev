// @wc3dev/procgeo public API: procedural geometry on three.js (tubes, blobs, shapes, merge ops).
import * as THREE from 'three/webgpu';

export const V3 = THREE.Vector3;
export { blobGeo, type Deform, deform, lumpy } from './blob.ts';
export { type BranchShape, branchGeos } from './branches.ts';
export { type FieldGrid, type Hills, heightField, hillsH } from './height-field.ts';
export { instancedGeo, merge, triCount, xf } from './mesh-ops.ts';
export { areaNormals } from './normals.ts';
export { beamGeo, roughBox, stakeGeo } from './shapes.ts';
export { type TubeOpts, tubeGeo } from './tube.ts';
export type { Mat, Scale, Vec3 } from './types.ts';
