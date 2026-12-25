// Shared triplanar materials: bare rock (rubble, stone walls) and bark (dead trees, wooden walls).
import type * as THREE from 'three/webgpu';
import { SURF, SURF_NAMES, type SurfName } from './bake.ts';
import { type TriLayer, triMat } from './tri-mat.ts';

/** Numbers of each triplanar surface layer. */
const TRI: Record<SurfName, TriLayer> = {
  rock: { scale: 0.7, rough: [0.7, 1.0], nstr: 1.2, tint: [0.95, 0.95, 0.95] },
  bark: { scale: 0.8, rough: [0.7, 1.0], nstr: 1.3, tint: [1, 1, 1] },
};
const LAYERS = SURF_NAMES.map((n) => TRI[n]);

/** Named materials shared by models. */
export const M = Object.fromEntries(SURF_NAMES.map((n, i) => [n, triMat(SURF, LAYERS, i)])) as Record<
  SurfName,
  THREE.MeshStandardNodeMaterial
>;
