// The matriarch's painted hide: horn and shell as painted, flesh that is wet and lights up from inside, embers
// in the seams of her plates, burning eyes.
import { fbm, snoise } from '@wc3dev/render';
import { mix, positionGeometry, smoothstep, texture, uniform, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

export interface Dials {
  /** 0..: how hot the throat glows, how bright the eyes are, how wet the flesh is. */
  readonly maw: ReturnType<typeof uniform<'float', number>>;
  readonly eyes: ReturnType<typeof uniform<'float', number>>;
}
export const hideDials = (): Dials => ({ maw: uniform(0.15), eyes: uniform(1) });

export function hide(src: T.MeshStandardMaterial, { maw, eyes }: Dials): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial();
  Object.assign(m, { normalMap: src.normalMap, metalnessMap: src.metalnessMap, side: src.side });
  m.metalness = 0.35;
  if (!src.map || !src.roughnessMap) return m;
  const ink = texture(src.map).rgb;
  const { r, g, b } = ink;
  // flesh: red over green and blue alike; eyes: the brightest red there is on her
  const flesh = smoothstep(0.05, 0.2, r.sub(g.max(b).mul(1.25)));
  const eye = smoothstep(0.34, 0.56, r).mul(smoothstep(0.2, 0.36, r.sub(g.max(b).mul(1.3))));
  const beat = snoise(positionGeometry.mul(1.4).add(vec3(0, GU.uTime.mul(-1.6), 0)))
    .mul(0.35)
    .add(0.75);
  // a seam is red through and through, however dark; horn never is
  const seam = smoothstep(0.58, 0.76, r.sub(g).div(r.max(0.01))).mul(smoothstep(0.025, 0.09, r));
  // embers creep along her seams and never quite go out
  const ember = snoise(positionGeometry.mul(3.1).add(vec3(0, GU.uTime.mul(0.32), 0)))
    .mul(0.5)
    .add(0.5)
    .pow(1.6)
    .mul(0.55)
    .add(0.16);
  const veins = smoothstep(0.12, 0, fbm(positionGeometry.mul(2.6)).abs());
  m.colorNode = mix(ink.mul(1.12), ink.mul(vec3(1.25, 0.62, 0.62)), flesh.mul(0.7));
  m.roughnessNode = mix(texture(src.roughnessMap).g.max(0.34), 0.16, flesh.mul(0.85));
  m.emissiveNode = vec3(1.5, 0.16, 0.035)
    .mul(flesh.mul(eye.oneMinus()))
    .mul(beat.mul(0.55).add(veins.mul(0.9)))
    .mul(maw)
    .add(vec3(2.6, 0.17, 0.03).mul(seam.mul(eye.oneMinus())).mul(ember).mul(eyes.min(1)))
    .add(vec3(3.2, 0.42, 0.06).mul(eye).mul(eyes).mul(GU.uNight.mul(0.8).add(0.55)));
  return m;
}
