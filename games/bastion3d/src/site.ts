// Per-cell ground textures: site map (trampled ground, contact AO, forest floor) and territory, updated on the CPU.
import { clamp } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import type { Building } from './buildings.ts';
import { SITE } from './data/terrain.ts';
import { CELL, gBlock, HALF, inMap, N, NN, terrData } from './grid.ts';

function dataTex(data: Uint8Array, format: THREE.PixelFormat): THREE.DataTexture {
  const t = new THREE.DataTexture(data, N, N, format, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const siteData = new Uint8Array(NN * 4);
/** Texture coordinate of world `xz` in the per-cell textures below (one texel per grid cell). */
export const mapUV = (xz: THREE.Node<'vec2'>): THREE.Node<'vec2'> => xz.add(HALF).div(N);

/** r trampled ground around buildings, g contact AO (buildings + trees), b forest floor; sample at mapUV. */
export const siteTex = dataTex(siteData, THREE.RGBAFormat);
/** Territory (1 texel per cell, R8). */
export const terrTex = dataTex(terrData, THREE.RedFormat);

const _sA = new Float32Array(NN);
const _sB = new Float32Array(NN);
/** Separable box blur, radius r cells. */
function blurInto(src: Float32Array, dst: Float32Array, r: number): void {
  for (let z = 0; z < N; z++) {
    let acc = 0;
    for (let x = -r; x <= r; x++) acc += src[z * N + clamp(x, 0, N - 1)];
    for (let x = 0; x < N; x++) {
      _sB[z * N + x] = acc / (2 * r + 1);
      acc += src[z * N + Math.min(x + r + 1, N - 1)] - src[z * N + Math.max(x - r, 0)];
    }
  }
  for (let x = 0; x < N; x++) {
    let acc = 0;
    for (let z = -r; z <= r; z++) acc += _sB[clamp(z, 0, N - 1) * N + x];
    for (let z = 0; z < N; z++) {
      dst[z * N + x] = acc / (2 * r + 1);
      acc += _sB[Math.min(z + r + 1, N - 1) * N + x] - _sB[Math.max(z - r, 0) * N + x];
    }
  }
}

/** Building cells at 1, a ring around non-wall buildings at SITE.ringWear. */
function trampled(blds: readonly Building[]): void {
  _sA.fill(0);
  for (const b of blds) if (b.alive) stamp(b);
}
function stamp(b: Building): void {
  const r = b.def.wall ? 0 : SITE.ring;
  const w = b.def.w;
  const ix0 = Math.floor(b.x + HALF - w / 2);
  const iz0 = Math.floor(b.z + HALF - w / 2);
  for (let dz = -r; dz < w + r; dz++)
    for (let dx = -r; dx < w + r; dx++) {
      const x = ix0 + dx;
      const z = iz0 + dz;
      const v = dx >= 0 && dz >= 0 && dx < w && dz < w ? 1 : SITE.ringWear;
      if (inMap(x, z)) _sA[z * N + x] = Math.max(_sA[z * N + x], v);
    }
}

const tramp = new Float32Array(NN);
const contact = new Float32Array(NN);
let forest: Float32Array | null = null;
export function siteUpdate(blds: readonly Building[] = []): void {
  if (!forest) {
    for (let c = 0; c < NN; c++) _sA[c] = gBlock[c] === CELL.tree ? 1 : 0;
    forest = new Float32Array(NN);
    blurInto(_sA, forest, SITE.blur.forest);
  }
  trampled(blds);
  blurInto(_sA, tramp, SITE.blur.wear);
  for (let c = 0; c < NN; c++) _sA[c] = gBlock[c] !== CELL.free ? 1 : 0;
  blurInto(_sA, contact, SITE.blur.contact);
  const { gain } = SITE;
  for (let c = 0; c < NN; c++) {
    const k = c * 4;
    siteData[k] = Math.min(255, tramp[c] * gain.wear);
    siteData[k + 1] = Math.min(255, contact[c] * gain.contact);
    siteData[k + 2] = Math.min(255, forest[c] * gain.forest);
    siteData[k + 3] = 255;
  }
  siteTex.needsUpdate = true;
}
siteUpdate();
