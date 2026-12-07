// Per-cell ground textures: site map (trampled ground, contact AO, forest floor) and territory, updated on the CPU.
import { clamp } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import type { Building } from './buildings.ts';
import { MAP_SIZES } from './data/map.ts';
import { SITE } from './data/terrain.ts';
import { CELL, gBlock, HALF, inMap, N, NN, terrData } from './grid.ts';
import { GU } from './uniforms.ts';

/** Texels per texture edge: the largest map's cells; a smaller map uses the top-left N × N texels. */
const TEX_N = Math.max(...Object.values(MAP_SIZES));
const TEX_NN = TEX_N * TEX_N;

function dataTex(data: Uint8Array, format: THREE.PixelFormat): THREE.DataTexture {
  const t = new THREE.DataTexture(data, TEX_N, TEX_N, format, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const siteData = new Uint8Array(TEX_NN * 4);
const terrPix = new Uint8Array(TEX_NN);
/** Texture coordinate of world `xz` in the per-cell textures below (one texel per grid cell). */
export const mapUV = (xz: THREE.Node<'vec2'>): THREE.Node<'vec2'> => xz.add(GU.uMapHalf).div(TEX_N);

/** r trampled ground around buildings, g contact AO (buildings + trees), b forest floor; sample at mapUV. */
export const siteTex = dataTex(siteData, THREE.RGBAFormat);
/** Territory (1 texel per cell, R8); refresh with terrUpdate. */
export const terrTex = dataTex(terrPix, THREE.RedFormat);

// scratch, sized for the largest map; the map's cells use stride N
const _sA = new Float32Array(TEX_NN);
const _sB = new Float32Array(TEX_NN);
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

const tramp = new Float32Array(TEX_NN);
const contact = new Float32Array(TEX_NN);
const forest = new Float32Array(TEX_NN);
/** Forest floor of the map on the grid (trees never change during a game); after a new map, before siteUpdate. */
export function siteMap(): void {
  siteData.fill(0);
  terrPix.fill(0);
  for (let c = 0; c < NN; c++) _sA[c] = gBlock[c] === CELL.tree ? 1 : 0;
  blurInto(_sA, forest, SITE.blur.forest);
  terrUpdate();
}

export function siteUpdate(blds: readonly Building[] = []): void {
  trampled(blds);
  blurInto(_sA, tramp, SITE.blur.wear);
  for (let c = 0; c < NN; c++) _sA[c] = gBlock[c] === CELL.tree || gBlock[c] === CELL.building ? 1 : 0;
  blurInto(_sA, contact, SITE.blur.contact);
  const { gain } = SITE;
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const c = z * N + x;
      const k = (z * TEX_N + x) * 4;
      siteData[k] = Math.min(255, tramp[c] * gain.wear);
      siteData[k + 1] = Math.min(255, contact[c] * gain.contact);
      siteData[k + 2] = Math.min(255, forest[c] * gain.forest);
      siteData[k + 3] = 255;
    }
  siteTex.needsUpdate = true;
}

/** Copies the territory grid into its texture. */
export function terrUpdate(): void {
  for (let z = 0; z < N; z++) terrPix.set(terrData.subarray(z * N, (z + 1) * N), z * TEX_N);
  terrTex.needsUpdate = true;
}
