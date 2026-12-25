// What each building material brings to the shared graph: its numbers and the masks read from its textures.
import { perMaterial } from '@wc3dev/render';
import { attribute, clamp, dot, float, max, positionGeometry, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { STUDY_FINISH as F } from '../data/building-study.ts';

type Mat = THREE.MeshStandardNodeMaterial;
/** What differs between the materials on one graph (`userData`: plain numbers, they survive `clone()`). */
export interface Traits {
  finish: number;
  rank: number;
  port: number;
  grass: number;
  recess: number;
  active: number;
  basin: number;
}
export const trait = (key: keyof Traits): THREE.UniformNode<'float', number> =>
  perMaterial(uniform(0), (m) => (m.userData as Traits)[key]);

export function channels(source: Mat) {
  if (!source.map || !source.roughnessMap || !source.normalMap) throw new Error('Missing building PBR maps');
  const base = perMaterial(texture(source.map, uv()), (m: Mat) => m.map as THREE.Texture);
  const mr = perMaterial(texture(source.roughnessMap, uv()), (m: Mat) => m.roughnessMap as THREE.Texture);
  const ao = attribute('color', 'vec3').r;
  const luma = dot(base.rgb, vec3(...F.luma));
  const broad = dot(base.bias(float(F.relief)).rgb, vec3(...F.luma));
  const micro = clamp(luma.add(0.035).div(broad.add(0.035)), 0.76, 1.26);
  const ground = smoothstep(0, F.ground, positionGeometry.y).mul(0.21).add(0.79);
  const pigment = base.rgb
    .mul(micro)
    .mul(clamp(ao.mul(0.78).add(0.48), 0.48, 1.13))
    .mul(ground);
  const gold = smoothstep(0.026, 0.16, base.r.sub(base.b)).mul(smoothstep(0.002, 0.042, base.g.sub(base.b)));
  const red = smoothstep(0.04, 0.36, base.r.sub(base.g.mul(1.45)));
  const blue = smoothstep(0.01, 0.17, base.b.sub(base.r));
  const green = smoothstep(0.035, 0.37, base.g.sub(max(base.r, base.b)));
  const aqua = smoothstep(0.04, 0.26, base.g.sub(base.r));
  return { base, mr, ao, luma, pigment, gold, red, blue, green, aqua };
}
export type Channels = ReturnType<typeof channels>;

/** The same channels worked out once, here: call it at the top of an `Fn` that branches. Left to themselves the
 *  textures are sampled again in every branch (79 samples in the wet buildings' shader). */
export const settled = (c: Channels): Channels =>
  Object.fromEntries(Object.entries(c).map(([k, v]) => [k, (v as THREE.Node<'vec4'>).toVar()])) as unknown as Channels;
