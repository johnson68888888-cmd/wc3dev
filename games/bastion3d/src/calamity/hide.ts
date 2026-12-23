// The matriarch's painted hide: horn and shell as painted, flesh that is wet and lights up from inside, amber eyes.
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
  // flesh: red over green and blue alike; eyes: orange, bright, no blue
  const flesh = smoothstep(0.05, 0.2, r.sub(g.max(b).mul(1.25)));
  const amber = smoothstep(0.3, 0.55, r)
    .mul(smoothstep(0.12, 0.3, r.sub(b.mul(2.2))))
    .mul(smoothstep(0.1, 0.24, g.sub(b)));
  const eye = amber.mul(smoothstep(0.62, 0.4, g.div(r.max(0.02))));
  const beat = snoise(positionGeometry.mul(1.4).add(vec3(0, GU.uTime.mul(-1.6), 0)))
    .mul(0.35)
    .add(0.75);
  const veins = smoothstep(0.12, 0, fbm(positionGeometry.mul(2.6)).abs());
  m.colorNode = mix(ink.mul(1.12), ink.mul(vec3(1.25, 0.62, 0.62)), flesh.mul(0.7));
  m.roughnessNode = mix(texture(src.roughnessMap).g.max(0.34), 0.16, flesh.mul(0.85));
  m.emissiveNode = vec3(1.5, 0.16, 0.035)
    .mul(flesh.mul(eye.oneMinus()))
    .mul(beat.mul(0.55).add(veins.mul(0.9)))
    .mul(maw)
    .add(vec3(2.4, 0.85, 0.08).mul(eye).mul(eyes).mul(GU.uNight.mul(0.8).add(0.55)));
  return m;
}
