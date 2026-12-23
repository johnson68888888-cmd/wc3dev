// The emperor's own fire: pale green, slow and cold. It smoulders in the seams of his bones and flares as he strikes.
import { fbm, snoise } from '@wc3dev/render';
import { mix, positionGeometry, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import type { Tint } from '../fx/fire-stage.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
export const SOUL: Tint = [0.1, 0.62, 0.3];
/** Torn sheets of it: white at the root, green in the body, soot where it goes out. */
export function graveMelt(heat: F, flow: F, fine: F): T.Node<'vec3'> {
  const k = heat.mul(0.95).add(flow.mul(0.5)).add(fine.mul(0.24)).sub(0.42);
  const skin = mix(vec3(0.003, 0.014, 0.012), vec3(0.008, 0.2, 0.105), smoothstep(0.04, 0.3, k));
  const body = mix(skin, vec3(0.1, 0.95, 0.42), smoothstep(0.26, 0.56, k));
  return mix(body, vec3(1.7, 2.3, 1.5), smoothstep(0.52, 0.86, k));
}
export type Flare = ReturnType<typeof uniform<'float', number>>;
export const flareDial = (): Flare => uniform(0.2);

/** Bone and robe as painted; fire creeps along the cracks of the one and the stitched runes of the other. */
export function graveBone(src: T.MeshStandardMaterial, flare: Flare): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial();
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.45, side: T.DoubleSide });
  if (!map) return m;
  const { r, g, b } = texture(map).rgb;
  const bone = smoothstep(0.05, 0.22, g).mul(smoothstep(0.62, 0.78, g.div(r.max(0.01))));
  const rune = smoothstep(0.05, 0.16, r.sub(g.max(b).mul(1.5)));
  const p = positionGeometry;
  const creep = vec3(0, GU.uTime.mul(-0.05), 0);
  const crack = smoothstep(0.085, 0, fbm(p.mul(17).add(creep)).abs());
  const lick = snoise(p.mul(9).add(vec3(0, GU.uTime.mul(-0.9), 0)))
    .mul(0.4)
    .add(0.7);
  const lit = crack.mul(bone).add(rune.mul(0.7)).mul(lick);
  m.emissiveNode = mix(vec3(0.05, 0.9, 0.42), vec3(0.8, 2, 1.3), flare.mul(0.45).min(1))
    .mul(lit)
    .mul(flare);
  return m;
}
