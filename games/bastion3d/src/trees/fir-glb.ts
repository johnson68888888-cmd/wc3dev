// The Hunyuan fir: a painted low-poly GLB (lod0 near, lod1 far), baked to the coarse pine's height and footprint so
// the shared instance matrices fit it. Geometries are filled in place once loaded (cells and the fall meshes hold
// them).

import { perMaterial, shareGraph, worldGeometry } from '@wc3dev/render';
import {
  dot,
  max,
  mix,
  normalLocal,
  positionGeometry,
  positionLocal,
  positionWorld,
  smoothstep,
  texture,
  uv,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import firUrl from '../assets/models/fir.glb?url';
import { WIND } from '../data/terrain.ts';
import { SNOW_LOOK } from '../data/weather.ts';
import { modelFiles } from '../render/gltf.ts';
import { GU } from '../render/uniforms.ts';
import { windSway } from '../weather/wind.ts';
import { fogLight } from '../world/fog-tex.ts';

/** Footprint widening over the model's own (Hunyuan's fir is slimmer than the game's pines). */
const WIDEN = 1.4;

export const firNear = new THREE.BufferGeometry();
export const firFar = new THREE.BufferGeometry();

/**
 * Snow lies on faces whose normal's up component is past SNOW_UP[0], fully past SNOW_UP[1] (steep sides stay green).
 */
const SNOW_UP = [0.55, 0.95] as const;

/** Grade of the painted colours toward the game's darker, muted forest: saturation kept, brightness gain. */
const GRADE = { sat: 0.7, gain: 0.55 } as const;

/** Branches sway above WIND.treeFrom m (after instancing, so the phase also varies over the tree). */
export const sway = (): THREE.Node<'vec3'> => {
  const p = positionLocal;
  const h = max(positionGeometry.y.sub(WIND.treeFrom), 0);
  return p.add(windSway(p.x, p.z, h, WIND.tree));
};

/** Painted bark and needles (graded), snow frost on up-facing surfaces, fog of war; `position` sways with the wind.
 *  `first` gives the type of the map. */
function firGraph(first: THREE.Texture): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  const frost = GU.uSnow.mul(SNOW_LOOK.trees).mul(smoothstep(SNOW_UP[0], SNOW_UP[1], normalLocal.y));
  const map = (o: THREE.MeshStandardMaterial): THREE.Texture => o.map ?? first;
  const tex = perMaterial(texture(first, uv()), map).rgb;
  const graded = mix(vec3(dot(tex, vec3(0.3, 0.59, 0.11))), tex, GRADE.sat).mul(GRADE.gain);
  const rgb = mix(graded, vec3(...SNOW_LOOK.frost), frost);
  m.colorNode = rgb.mul(fogLight(positionWorld.xz));
  m.positionNode = sway();
  return m;
}
let graph: THREE.MeshStandardNodeMaterial | undefined;
/** What grows and lies in the forest, painted from its own map: an empty one until the model is here. */
export function firMat(map = new THREE.Texture()): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ map, roughness: 0.85, metalness: 0 });
  graph ??= firGraph(map);
  shareGraph(graph, m);
  return m;
}
/** The firs' own, every forest's. */
export const firSkin = firMat();

function bake(src: THREE.Mesh, into: THREE.BufferGeometry, height: number): void {
  const g = worldGeometry(src, { position: 3, normal: 3, uv: 2 });
  g.computeBoundingBox();
  const b = g.boundingBox as THREE.Box3;
  const k = height / (b.max.y - b.min.y);
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.scale(k * WIDEN, k, k * WIDEN);
  for (const name of ['position', 'normal', 'uv'] as const) into.setAttribute(name, g.getAttribute(name));
  into.setIndex(g.index);
  into.computeBoundingBox();
  into.computeBoundingSphere();
}

let loaded: Promise<void> | null = null;
/** Loads the fir once, baked to `height` m. */
export function loadFir(height: number): Promise<void> {
  loaded ??= modelFiles.load(firUrl).then((gltf) => {
    gltf.scene.updateMatrixWorld(true);
    const mesh = (name: string): THREE.Mesh => gltf.scene.getObjectByName(name) as THREE.Mesh;
    bake(mesh('lod0'), firNear, height);
    bake(mesh('lod1'), firFar, height);
    const src = (mesh('lod0').material as THREE.MeshStandardMaterial).map as THREE.Texture;
    src.anisotropy = 4;
    firSkin.map = src;
  });
  return loaded;
}
