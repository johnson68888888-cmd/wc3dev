// Building models by key: the Tripo GLB parts (building-glb.ts); Node tests, which load no assets, get a stand-in box.

import type { ModelPart } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { CITY_SCALE } from '../data/building-study.ts';
import { FIRE_SCALE } from '../data/shots.ts';
import { HORDE_MAT, SURF_MAT } from '../render/materials.ts';
import { LAYER_ATTR } from '../render/tri-mat.ts';
import { studyModels } from './building-glb.ts';
import { siegeKeys } from './siege-parts.ts';
import { isHordeModel } from './site-logic.ts';
import { gateFlags } from './site-props.ts';

/** A flame on a building (any level), model space m: size `s`, `lit` casts light. */
export interface FlameMount {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly s: number;
  readonly lit: boolean;
}
/** Flames per building key, on the braziers its models carry. */
export const FLAME_MOUNTS: Readonly<Record<string, readonly FlameMount[]>> = {
  gate: [-1, 1].map((s) => ({ x: s * 1.15, y: 1.11, z: 0.49, s: 0.24, lit: true })),
  cc: [-1, 1].map((s) => ({
    x: s * 0.88 * CITY_SCALE,
    y: 1.06 * CITY_SCALE,
    z: 3.16 * CITY_SCALE,
    s: 0.44 * CITY_SCALE,
    lit: true,
  })),
  mercenaryCamp: [-1, 1].map((s) => ({ x: s * 0.54, y: 0.42, z: 2, s: 0.23, lit: true })),
  barracks: [-1, 1].map((s) => ({ x: s * 0.63, y: 0.7, z: 1.61, s: 0.28, lit: true })),
  brazier: [{ x: 0, y: 0.92, z: 0, s: 0.61, lit: true }],
};

/** Building keys and their level models that a game needs (the GLB loader registers the same names). */
const BASE_KEYS = [
  ...['hive', 'nest', 'totem', 'pit', 'spike', 'pool', 'cc', 'house', 'saw', 'saw2', 'saw3', 'dock', 'dock2', 'dock3'],
  ...[
    'gate',
    'frost',
    'frost2',
    'tower',
    'tower2',
    'tower3',
    'lookout',
    'warehouse',
    'ballista2',
    'ballista',
    'catapult',
  ],
  ...['ballistaTop', 'mercenaryCamp', 'lordAltar', 'barracks', 'altar', 'well', 'oil', 'brazier', 'shop'],
];
const MODEL_CACHE = new Map(studyModels);
/** Every model key: building keys, level models and the ballista turret. */
export const MODEL_KEYS: readonly string[] = [
  ...BASE_KEYS,
  ...['blade', 'skiff', 'portcullis', 'gun', 'cc2', 'cc3', 'house2', 'catapult2', ...siegeKeys].filter((k) =>
    studyModels.has(k),
  ),
];
/** Stand-in for a model without a GLB (Node tests): a 1 m box on the ground, layer 0 of the shared surface. */
function standIn(key: string): ModelPart[] {
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  geo.setAttribute(
    LAYER_ATTR,
    new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count), 1),
  );
  return [{ geo, mat: isHordeModel(key) ? HORDE_MAT : SURF_MAT }];
}
/** Parts of model `key`, shared geometry built once. */
export function modelParts(key: string): ModelPart[] {
  let parts = MODEL_CACHE.get(key);
  if (!parts) {
    parts = standIn(key);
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
export function modelFor(key: string): THREE.Group {
  const g = new THREE.Group();
  for (const { mat, geo } of modelParts(key)) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }
  return g;
}
