// Ground corner heights as a half-float texture, uploaded per map: shaders that follow the terrain sample it (water
// depth over the bed, light pools hugging the ground). Linear filtering matches groundY's bilinear corners.
import { float, texture } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { MAX_MAP_EDGE } from '../data/map.ts';
import { GU } from '../render/uniforms.ts';
import { N } from './grid.ts';
import { gCorner } from './heights.ts';

// sized for the largest map's corners, so the materials sampling it never change
const TN = MAX_MAP_EDGE + 1;
const data = new Uint16Array(TN * TN);
const tex = new THREE.DataTexture(data, TN, TN, THREE.RedFormat, THREE.HalfFloatType);
tex.magFilter = THREE.LinearFilter;
tex.minFilter = THREE.LinearFilter;

/** Uploads the map's corner heights (after genMap). */
export function cornerTexBuild(): void {
  const M = N + 1;
  // texels past the map repeat its edge, as the clamped ground does
  for (let iz = 0; iz < TN; iz++)
    for (let ix = 0; ix < TN; ix++)
      data[iz * TN + ix] = THREE.DataUtils.toHalfFloat(gCorner[Math.min(iz, N) * M + Math.min(ix, N)]);
  tex.needsUpdate = true;
}

/** Height of the ground at a point, for whoever has other metres than the world's. */
export type Relief = (xz: THREE.Node<'vec2'>) => THREE.Node<'float'>;
/** Ground height at world `xz` (TSL; level 0, so vertex shaders may sample it too). */
export function cornerHeight(xz: THREE.Node<'vec2'>): THREE.Node<'float'> {
  return texture(tex, xz.add(GU.uMapHalf).add(0.5).div(TN)).level(float(0)).r;
}
