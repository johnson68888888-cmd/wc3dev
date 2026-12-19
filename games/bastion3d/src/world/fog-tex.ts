// Fog of war on the terrain: a small R8 texture of the vision grid (explored / in sight), bilinear-smoothed, that the
// ground, grass and tree shaders multiply their colour by. Refilled only when the vision grid changes (visionVer).

import { opaque } from '@wc3dev/render';
import { positionWorld, texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { VISION } from '../data/game.ts';
import { GU } from '../render/uniforms.ts';
import { FOG_N, fogFill } from './fog-fill.ts';
import { fogOn, VN, vExplored, visionVer, vVisible } from './vision.ts';

/** Texture coordinate of world `xz` in fogTex (one texel per vision cell from the map's corner). */
const fogUV = (xz: THREE.Node<'vec2'>): THREE.Node<'vec2'> => xz.add(GU.uMapHalf).div(FOG_N * VISION.cell);

const data = new Uint8Array(FOG_N * FOG_N).fill(255);
/** Terrain light per vision cell (R8, 255 = lit); sample at fogUV. */
export const fogTex = new THREE.DataTexture(data, FOG_N, FOG_N, THREE.RedFormat, THREE.UnsignedByteType);
fogTex.magFilter = fogTex.minFilter = THREE.LinearFilter;
fogTex.needsUpdate = true;

/** Terrain light (0..1) at world `xz`: every terrain-lit material multiplies its colour by it. */
export const fogLight = (xz: THREE.Node<'vec2'>): THREE.Node<'float'> => texture(fogTex, fogUV(xz)).r;

let seenVer = -1;
let seenOn = true;

/** Per display frame: refills the texture when the vision grid or the fog switch changed. */
export function fogUpdate(): void {
  const on = fogOn();
  if (seenVer === visionVer && seenOn === on) return;
  seenVer = visionVer;
  seenOn = on;
  fogFill(data, FOG_N, VN, vExplored, vVisible, !on);
  fogTex.needsUpdate = true;
}

/** Fog-lit clone of a shared triplanar material (M.bark / M.rock stay plain for walls and debris). */
export function foggedMat(src: THREE.MeshStandardNodeMaterial): THREE.MeshStandardNodeMaterial {
  const m = src.clone();
  m.colorNode = opaque((src.colorNode as THREE.Node<'vec4'>).rgb.mul(fogLight(positionWorld.xz)));
  return m;
}
