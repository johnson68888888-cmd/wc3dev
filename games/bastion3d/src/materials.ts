// Shared materials: procedural surfaces (flesh, bone, metal...), triplanar baked materials, emissive and pus.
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
  Object.entries(SURF_OF).map(([k, n]) => [k, triMat(SURF, TRI_LAYERS, SURF_NAMES.indexOf(n))]),
) as Record<SurfKey, THREE.MeshStandardNodeMaterial>;

/** Named materials shared by models (Kit palette, boss, walls). */
export const M = {
  ...bruteMats(GU),
  metal: surf({
    a: [0.3, 0.29, 0.28],
    b: [0.18, 0.17, 0.16],
    c: [0.26, 0.09, 0.03],
    d: [0.03, 0.015, 0.01],
    ns: 5.0,
    bump: 0.008,
    rough: 0.32,
    metal: 1.0,
    kind: 'metal',
    cmix: 0,
    world: true,
  }),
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
  coal: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(3.0, 0.8, 0.12) }),
  window: new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(2.4, 1.1, 0.35) }),
} as const;

/** Every triplanar surface in one material (per-vertex `LAYER_ATTR`) and the layer of each surface material. */
export const SURF_MAT = triMat(SURF, TRI_LAYERS, null);
export const SURF_LAYER: ReadonlyMap<THREE.Material, number> = new Map(
  Object.entries(SURF_OF).map(([k, n]) => [SURFS[k as SurfKey], SURF_NAMES.indexOf(n)]),
);
