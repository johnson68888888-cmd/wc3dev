// Which domain's ground lies where (view): a texel per cell holds how far it covers and whose it is; refilled per map.
import { smooth } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { DOMAIN_SOIL, type DomainSoil, SOIL_LOOK } from '../data/domain-soil.ts';
import { DOMAIN_IDS } from '../data/domains.ts';
import { MAX_MAP_EDGE } from '../data/map.ts';
import { cellsRound, DOMAINS, type DomainSpot, domainRounds } from './domain-ground.ts';
import { cellX, cellZ, N } from './grid.ts';

const TEX_N = MAX_MAP_EDGE;
const data = new Uint8Array(TEX_N * TEX_N * 2);
/** r cover, g row in DOMAIN_IDS × ROW_STEP (even past the border, so that filtering never mixes two); at mapUV. */
export const domainTex = new THREE.DataTexture(data, TEX_N, TEX_N, THREE.RGFormat, THREE.UnsignedByteType);
domainTex.magFilter = domainTex.minFilter = THREE.LinearFilter;
domainTex.needsUpdate = true;
export const ROW_STEP = 40;
/** Metres past its border at which a cell still knows its domain. */
const SKIRT = 3;

/** Metres (x, z) lies inside the border of `d`; below 0: outside. */
function depthIn(d: DomainSpot, x: number, z: number): number {
  let most = Number.NEGATIVE_INFINITY;
  for (const o of domainRounds(d)) most = Math.max(most, o.r - Math.hypot(o.x - x, o.z - z));
  return most;
}
/** Share of the ground at (x, z) that is domain `d`'s own. */
const soilCover = (d: DomainSpot, x: number, z: number): number => smooth(0, SOIL_LOOK.fade, depthIn(d, x, z));

export function domainTexBuild(): void {
  data.fill(0);
  for (const d of DOMAINS) {
    const row = DOMAIN_IDS.indexOf(d.id) * ROW_STEP;
    const paint = (c: number): void => {
      const k = (((c / N) | 0) * TEX_N + (c % N)) * 2;
      data[k] = soilCover(d, cellX(c), cellZ(c)) * 255;
      data[k + 1] = row;
    };
    for (const { x, z, r } of domainRounds(d)) cellsRound({ x, z, r: r + SKIRT }, paint);
  }
  domainTex.needsUpdate = true;
}
/** The soil at (x, z) once a domain's ground covers most of it. */
export function soilAt(x: number, z: number): DomainSoil | undefined {
  for (const d of DOMAINS)
    for (const o of domainRounds(d)) {
      const r = o.r - SOIL_LOOK.fade / 2;
      if (r > 0 && (o.x - x) ** 2 + (o.z - z) ** 2 < r * r) return DOMAIN_SOIL[d.id];
    }
  return undefined;
}
