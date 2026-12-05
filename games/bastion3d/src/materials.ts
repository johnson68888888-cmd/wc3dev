// Shared materials: the boss surfaces (flesh, bone, metal...), triplanar baked surfaces, cloth, burlap and window glow.
import { bruteMats } from '@wc3dev/brute';
import { type SurfOpts, surfMat } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { SURF, SURF_NAMES, type SurfName } from './bake.ts';
import { type TriLayer, triMat } from './tri-mat.ts';
import { GU } from './uniforms.ts';

const surf = (o: SurfOpts): THREE.MeshPhysicalNodeMaterial => surfMat(o, GU);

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
};
const TRI_LAYERS = SURF_NAMES.map((n) => TRI[n]);
/** Layers past the baked surfaces, for the merged building models: iron fittings and lit windows. */
const EXTRA = {
  iron: { tex: SURF_NAMES.indexOf('rock'), scale: 1.6, rough: [0.25, 0.6], metal: 1, tint: [1.2, 1.15, 1.1] },
  glow: { tint: [0, 0, 0], glow: [2.4, 1.1, 0.35], rough: [1, 1], tex: 0 },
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
} as const satisfies Record<string, SurfName>;
type SurfKey = keyof typeof SURF_OF;
const SURFS = Object.fromEntries(
  Object.entries(SURF_OF).map(([k, n]) => [k, triMat(SURF, ALL_LAYERS, SURF_NAMES.indexOf(n))]),
) as Record<SurfKey, THREE.MeshStandardNodeMaterial>;

/** Named materials shared by models (Kit palette, boss, walls). */
export const M = {
  ...bruteMats(GU),
  ...SURFS,
  cloth: surf({
    a: [0.35, 0.05, 0.03],
    b: [0.22, 0.03, 0.02],
    c: [0.12, 0.05, 0.03],
    d: [0.04, 0.01, 0.005],
    ns: 5,
    bump: 0.006,
    rough: 0.9,
    cmix: 0.4,
    side: THREE.DoubleSide,
    world: true,
  }),
  burlap: surf({
    a: [0.3, 0.24, 0.15],
    b: [0.22, 0.17, 0.1],
    c: [0.15, 0.11, 0.06],
    d: [0.05, 0.04, 0.02],
    ns: 9,
    bump: 0.008,
    rough: 0.95,
    cmix: 0.3,
  }),
  window: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(2.4, 1.1, 0.35) }),
} as const;

/** Every triplanar surface in one material (per-vertex `LAYER_ATTR`) and the layer of each surface material. */
export const SURF_MAT = triMat(SURF, ALL_LAYERS, null);
export const SURF_LAYER: ReadonlyMap<THREE.Material, number> = new Map<THREE.Material, number>([
  ...Object.entries(SURF_OF).map(([k, n]) => [SURFS[k as SurfKey], SURF_NAMES.indexOf(n)] as const),
  [M.metalL, extraLayer('iron')],
  [M.window, extraLayer('glow')],
]);
