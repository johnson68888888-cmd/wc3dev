// The god's shadows: a black flame in his shape, burning gold where it is torn, and dragged out behind as it flies.
import { snoise } from '@wc3dev/render';
import {
  modelWorldMatrix,
  modelWorldMatrixInverse,
  normalView,
  positionLocal,
  positionViewDirection,
  smoothstep,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';
import { ownPosition } from './lens-ink.ts';
import { goldFire } from './sun-ink.ts';

const dials = () => ({
  /** How much of it is gone 0..1; metres it is dragged out; how hot its edges are. */
  gone: uniform(0),
  smear: uniform(0),
  hot: uniform(1),
  way: uniform(new T.Vector3(0, 0, 1)),
});
export type ShadeDials = ReturnType<typeof dials>;
export function shadeInk(): { ink: T.Material; dials: ShadeDials } {
  const d = dials();
  const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false });
  const at = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
  // some of it holds the shape, the rest hangs back in tongues
  const loose = snoise(at.mul(0.36)).mul(0.5).add(0.5);
  const back = d.way.mul(loose.mul(loose).mul(d.smear).negate()).add(vec3(0, loose.mul(d.smear).mul(0.12), 0));
  m.positionNode = positionLocal.add(modelWorldMatrixInverse.mul(vec4(back, 0)).xyz);
  // it frays in threads along its flight
  const p = ownPosition.sub(d.way.mul(ownPosition.dot(d.way).mul(0.9)));
  const flow = snoise(vec3(p.x.mul(0.5), p.y.mul(0.28).sub(GU.uTime.mul(2.6)), p.z.mul(0.5)));
  const fine = snoise(p.mul(1.3).sub(vec3(0, GU.uTime.mul(4), 0)));
  const left = flow.mul(0.34).add(fine.mul(0.16)).add(0.5).sub(d.gone.mul(1.15).sub(0.08));
  m.maskNode = left.greaterThan(0);
  const graze = normalView.dot(positionViewDirection).abs().min(1).oneMinus();
  const edge = smoothstep(0.8, 1, graze.add(flow.mul(0.05))).max(
    smoothstep(0.05, 0, left)
      .mul(0.4)
      .mul(smoothstep(0.2, 0.6, d.gone)),
  );
  m.colorNode = goldFire(edge.mul(0.85))
    .mul(edge)
    .mul(d.hot)
    .add(vec3(0.008, 0.005, 0.006));
  return { ink: m, dials: d };
}
