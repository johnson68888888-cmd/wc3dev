// @wc3dev/procgeo public API: procedural geometry on three.js (tubes, blobs, shapes, merge / tag ops, rig helpers).
import * as THREE from 'three/webgpu';

export const V3 = THREE.Vector3;
export { bakeStatic } from './bake.ts';
export { blobGeo, type Deform, deform, lumpy } from './blob.ts';
export { type BranchShape, branchGeos } from './branches.ts';
export { type FieldGrid, type Hills, heightField, hillsH } from './height-field.ts';
export { instancedGeo, merge, tag, tagBy, triCount, twoSided, xf } from './mesh-ops.ts';
export { smoothNormals } from './normals.ts';
export { add, cone, joint, spike } from './rig.ts';
export { bakeRigid } from './rigid-skin.ts';
export { beamGeo, prismGeo, type RagOpts, ragGeo, roughBox, stakeGeo } from './shapes.ts';
export { type TubeOpts, tubeGeo } from './tube.ts';
export type { Mat, Rgb, Scale, Vec3 } from './types.ts';
