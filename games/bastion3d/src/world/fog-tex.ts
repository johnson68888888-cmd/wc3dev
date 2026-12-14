// Fog of war on the terrain: a small R8 texture of the vision grid (explored / in sight), bilinear-smoothed, that the
// ground, grass and tree shaders multiply their colour by. Refilled only when the vision grid changes (visionVer).

import { opaque } from '@wc3dev/render';
import { positionWorld, texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { VISION } from '../data/game.ts';
import { MAP_SIZES } from '../data/map.ts';
import { FOG_LIGHT } from '../data/terrain.ts';
import { FOG_SHADE, fogShade } from '../minimap/minimap-logic.ts';
import { GU } from '../render/uniforms.ts';
import { fogOn, VN, vExplored, visionVer, vVisible } from './vision.ts';

/** Texels per texture edge: the vision cells of the largest map. */
export const FOG_N = Math.ceil(Math.max(...Object.values(MAP_SIZES)) / VISION.cell);

/** Texel byte by FOG_SHADE. */
const LIGHT_BYTE = new Uint8Array(3);
LIGHT_BYTE[FOG_SHADE.none] = Math.round(FOG_LIGHT.none * 255);
LIGHT_BYTE[FOG_SHADE.dim] = Math.round(FOG_LIGHT.dim * 255);
LIGHT_BYTE[FOG_SHADE.dark] = Math.round(FOG_LIGHT.dark * 255);

/** Texel byte by `explored * 2 + visible` (flags are 0 / 1), built from FOG_SHADE via fogShade. */
const SHADE_LUT = Uint8Array.from({ length: 4 }, (_, i) => LIGHT_BYTE[fogShade(i >> 1, i & 1)]);

/** Fills the `n` × `n` texel grid `out` from a `vn` × `vn` vision grid: brightness by FOG_SHADE; texels beyond the
 *  grid count as never seen, `fogOff` lights everything. */
export function fogFill(
  out: Uint8Array,
  n: number,
  vn: number,
  explored: Uint8Array,
  visible: Uint8Array,
  fogOff: boolean,
): void {
  if (fogOff) {
    out.fill(255, 0, n * n);
    return;
  }
  const dark = LIGHT_BYTE[FOG_SHADE.dark];
  const w = Math.min(n, vn);
  for (let z = 0; z < w; z++) {
    const o = z * n;
    const i = z * vn;
    for (let x = 0; x < w; x++) out[o + x] = SHADE_LUT[(explored[i + x] << 1) | visible[i + x]];
    if (w < n) out.fill(dark, o + w, o + n);
  }
  if (w < n) out.fill(dark, w * n, n * n);
}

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
