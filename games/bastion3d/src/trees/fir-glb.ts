// The Hunyuan fir: a painted low-poly GLB (lod0 near, lod1 far), baked to the coarse pine's height and footprint so
// the shared instance matrices fit it. Geometries are filled in place once loaded (cells and the fall meshes hold
// them).
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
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
import { GU } from '../render/uniforms.ts';
import { windSway } from '../weather/wind.ts';
import { fogLight } from '../world/fog-tex.ts';

/** Footprint widening over the model's own (Hunyuan's fir is slimmer than the game's pines). */
const WIDEN = 1.4;

export const firNear = new THREE.BufferGeometry();
export const firFar = new THREE.BufferGeometry();
const map = new THREE.Texture();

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

/** Painted bark and needles (graded), snow frost on up-facing surfaces, fog of war; `position` sways with the wind. */
export function firMat(albedo = map): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  const frost = GU.uSnow.mul(SNOW_LOOK.trees).mul(smoothstep(SNOW_UP[0], SNOW_UP[1], normalLocal.y));
  const tex = texture(albedo, uv()).rgb;
  const graded = mix(vec3(dot(tex, vec3(0.3, 0.59, 0.11))), tex, GRADE.sat).mul(GRADE.gain);
  const rgb = mix(graded, vec3(...SNOW_LOOK.frost), frost);
  m.colorNode = rgb.mul(fogLight(positionWorld.xz));
  m.positionNode = sway();
  return m;
}

const floats = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute => {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
  return new THREE.BufferAttribute(out, a.itemSize);
};

function bake(src: THREE.Mesh, into: THREE.BufferGeometry, height: number): void {
  const g = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv'] as const)
    g.setAttribute(name, floats(src.geometry.getAttribute(name)));
  g.setIndex(src.geometry.index);
  g.applyMatrix4(src.matrixWorld);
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
  loaded ??= new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(firUrl)
    .then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const mesh = (name: string): THREE.Mesh => gltf.scene.getObjectByName(name) as THREE.Mesh;
      bake(mesh('lod0'), firNear, height);
      bake(mesh('lod1'), firFar, height);
      const src = (mesh('lod0').material as THREE.MeshStandardMaterial).map as THREE.Texture;
      map.copy(src);
      map.anisotropy = 4;
      map.needsUpdate = true;
    });
  return loaded;
}
