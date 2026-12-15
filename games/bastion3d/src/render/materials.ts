// Shared materials: boss surfaces (flesh, bone, metal...), triplanar baked surfaces (cloth, burlap too), window glow.
import { bruteMats } from '@wc3dev/brute';
import * as THREE from 'three/webgpu';
import { SURF, SURF_NAMES, type SurfName } from './bake.ts';
import { type TriLayer, triMat } from './tri-mat.ts';
import { GU } from './uniforms.ts';

export { HORDE_MAT } from './horde-material.ts';

/** Numbers of each triplanar surface layer. */
const TRI: Record<SurfName, TriLayer> = {
  rock: { scale: 0.7, rough: [0.7, 1.0], nstr: 1.2, tint: [0.95, 0.95, 0.95] },
  timber: { scale: 0.9, rough: [0.55, 0.95], tint: [1.05, 1.0, 0.95] },
  bark: { scale: 0.8, rough: [0.7, 1.0], nstr: 1.3 },
  planks: { scale: 0.62, rough: [0.45, 0.95], nstr: 1.2 },
  bricks: { scale: 0.55, rough: [0.6, 1.0], nstr: 1.4 },
  plaster: { scale: 0.42, rough: [0.7, 1.0], nstr: 1.0 },
  thatch: { scale: 0.55, rough: [0.8, 1.0], nstr: 1.5 },
  shingles: { scale: 0.55, rough: [0.4, 0.9], nstr: 1.4 },
  cloth: { scale: 1.1, rough: [0.85, 1.0], tint: [0.8, 0.11, 0.07] },
};
const TRI_LAYERS = SURF_NAMES.map((n) => TRI[n]);
/** Layers past the baked surfaces, for the merged building models: iron fittings and lit windows. */
const EXTRA = {
  iron: { tex: SURF_NAMES.indexOf('rock'), scale: 1.6, rough: [0.25, 0.6], metal: 1, tint: [1.2, 1.15, 1.1] },
  glow: { tint: [0, 0, 0], glow: [2.4, 1.1, 0.35], dayGlow: 0.08, rough: [1, 1], tex: 0 },
  burlap: { tex: SURF_NAMES.indexOf('cloth'), scale: 2.4, rough: [0.9, 1.0], nstr: 1.4, tint: [0.95, 0.72, 0.42] },
} as const satisfies Record<string, TriLayer>;
const ALL_LAYERS = [...TRI_LAYERS, ...Object.values(EXTRA)];
const extraLayer = (k: keyof typeof EXTRA): number => TRI_LAYERS.length + Object.keys(EXTRA).indexOf(k);
/** Triplanar material name → its surface layer. */
const SURF_OF = {
  rock: 'rock',
  wood: 'timber',
  bark: 'bark',
  planks: 'planks',
  stone: 'bricks',
  plaster: 'plaster',
  thatch: 'thatch',
  tiles: 'shingles',
  cloth: 'cloth',
} as const satisfies Record<string, SurfName>;
type SurfKey = keyof typeof SURF_OF;
const SURFS = Object.fromEntries(
  Object.entries(SURF_OF).map(([k, n]) => [k, triMat(SURF, ALL_LAYERS, SURF_NAMES.indexOf(n))]),
) as Record<SurfKey, THREE.MeshStandardNodeMaterial>;

/** Named materials shared by models (Kit palette, boss, walls). Full PBR bruteMats for the single centerpiece Boss. */
export const M = {
  ...bruteMats(GU, false),
  ...SURFS,
  burlap: triMat(SURF, ALL_LAYERS, extraLayer('burlap')),
  window: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(2.4, 1.1, 0.35) }),
} as const;

/** Every triplanar surface in one material (per-vertex `LAYER_ATTR`) and the layer of each surface material. */
export const SURF_MAT = triMat(SURF, ALL_LAYERS, null);
export const SURF_LAYER: ReadonlyMap<THREE.Material, number> = new Map<THREE.Material, number>([
  ...Object.entries(SURF_OF).map(([k, n]) => [SURFS[k as SurfKey], SURF_NAMES.indexOf(n)] as const),
  [M.metalL, extraLayer('iron')],
  [M.window, extraLayer('glow')],
  [M.burlap, extraLayer('burlap')],
]);
