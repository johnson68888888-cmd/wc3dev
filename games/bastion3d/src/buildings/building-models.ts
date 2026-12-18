// Procedural building models (Kit), merged once per model key (instanced by the building view).

import { Kit } from '@wc3dev/kit';
import { type ModelPart, mergeLayers } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { CITY_SCALE } from '../data/building-study.ts';
import { type TISSUE, TISSUE_NAMES } from '../data/horde-art.ts';
import { FIRE_SCALE } from '../data/shots.ts';
import { HORDE_MAT, M, SURF_LAYER, SURF_MAT } from '../render/materials.ts';
import { LAYER_ATTR } from '../render/tri-mat.ts';
import { ALTAR_BRAZIER } from './altar-model.ts';
import { studyModels } from './building-glb.ts';
import { BRAZIER_FLAME, BRAZIER_POST, CC_BRAZIER, MODELS } from './building-recipes.ts';
import { DOCK_BRAZIER } from './saw-dock-models.ts';
import { siegeKeys } from './siege-parts.ts';
import { isHordeModel } from './site-logic.ts';
import { gateFlags } from './site-props.ts';
import { TOWER_BRAZIER } from './tower-model.ts';

/** Kit palette: every material of M under its own name, plus the names the models use for a few of them (Kit's
 *  `metal` is the boss's light metal). */
const PAL = { ...M, roof: M.tiles, glow: M.window, metal: M.metalL };
// Kit groups by material identity. The horde's tokens become layers of one animated material before rendering.
const ORGANIC = {
  flesh: M.flesh,
  sinew: M.horn,
  rot: M.dark,
  maw: M.mouth,
  ivory: M.bone,
  egg: M.pus,
  blood: M.gem,
  bubble: M.eye,
} satisfies Record<keyof typeof TISSUE, THREE.Material>;
const TISSUE_LAYER = new Map(TISSUE_NAMES.map((k, i) => [ORGANIC[k], i]));
/** A flame on a building (any level), model space m: size `s`, `lit` casts light. */
export interface FlameMount {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly s: number;
  readonly lit: boolean;
}
/** Flames per building key, on the braziers its models carry. */
export const FLAME_MOUNTS: Readonly<Record<string, readonly FlameMount[]>> = studyModels.size
  ? {
      gate: [-1, 1].map((s) => ({ x: s * 1.15, y: 1.11, z: 0.49, s: 0.24, lit: true })),
      cc: [-1, 1].map((s) => ({
        x: s * 0.88 * CITY_SCALE,
        y: 1.06 * CITY_SCALE,
        z: 3.16 * CITY_SCALE,
        s: 0.44 * CITY_SCALE,
        lit: true,
      })),
      barracks: [-1, 1].map((s) => ({ x: s * 0.63, y: 0.7, z: 1.61, s: 0.28, lit: true })),
      brazier: [{ x: 0, y: 0.92, z: 0, s: 0.61, lit: true }],
    }
  : {
      cc: [-1, 1].map((s) => ({
        x: s * CC_BRAZIER.x,
        y: CC_BRAZIER.post + BRAZIER_FLAME,
        z: CC_BRAZIER.z,
        s: 0.7,
        lit: true,
      })),
      tower: [{ ...TOWER_BRAZIER, y: TOWER_BRAZIER.y + 0.15, s: 0.45, lit: true }],
      altar: [{ ...ALTAR_BRAZIER, s: 0.55, lit: true }],
      dock: [{ ...DOCK_BRAZIER, y: DOCK_BRAZIER.y + 0.15, s: 0.48, lit: true }],
      brazier: [{ x: 0, y: BRAZIER_POST + BRAZIER_FLAME, z: 0, s: 1.15, lit: true }],
    };

const MODEL_CACHE = new Map(studyModels);
/** Every model key: building keys, level models and the ballista turret. */
export const MODEL_KEYS: readonly string[] = [
  ...Object.keys(MODELS),
  ...['blade', 'skiff', 'portcullis', 'gun', 'cc2', 'cc3', 'house2', 'catapult2', ...siegeKeys].filter((k) =>
    studyModels.has(k),
  ),
];
/** Merged parts of model `key`, built once (shared geometry); every triplanar surface is one part (`SURF_MAT`).
 *  `build`: a recipe from outside MODELS (map landmarks), cached under its own key. */
export function modelParts(key: string, build = MODELS[key]): ModelPart[] {
  let parts = MODEL_CACHE.get(key);
  if (!parts) {
    if (!build) throw new Error(`no building model '${key}'`);
    const living = isHordeModel(key);
    const k = new Kit(living ? ORGANIC : PAL);
    build(k);
    parts = living
      ? mergeLayers(k.merged(), TISSUE_LAYER, HORDE_MAT, LAYER_ATTR)
      : mergeLayers(k.merged(), SURF_LAYER, SURF_MAT, LAYER_ATTR);
    MODEL_CACHE.set(key, parts);
  }
  if (key === 'gate' && !MODEL_CACHE.has('gatePennants')) {
    const flags = gateFlags();
    MODEL_CACHE.set('gatePennants', flags);
    parts = [...parts, ...flags];
    MODEL_CACHE.set(key, parts);
  }
  return parts;
}
const TOP_CACHE = new Map<string, number>();
/** Height of model `key` over its base, m (top of its bounds): sites rise to it, health bars float over it. */
export function modelTop(key: string): number {
  let top = TOP_CACHE.get(key);
  if (top === undefined) {
    top = 0;
    const full = key === 'ballista' && studyModels.has('ballistaFull') ? 'ballistaFull' : key;
    for (const { geo } of modelParts(full)) {
      geo.computeBoundingBox();
      top = Math.max(top, (geo.boundingBox as THREE.Box3).max.y);
    }
    if (key === 'catapult2' && studyModels.size) top *= FIRE_SCALE;
    TOP_CACHE.set(key, top);
  }
  return top;
}
/** A new group sharing the cached merged geometry of model `key` (placement ghost, geometry fingerprint, landmarks). */
export function modelFor(key: string, build?: (k: Kit) => void): THREE.Group {
  const g = new THREE.Group();
  for (const { mat, geo } of modelParts(key, build)) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}
