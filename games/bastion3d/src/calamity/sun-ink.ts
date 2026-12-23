// The fire of the eclipsed god's sword as materials: along an edge, and along a leaping arc.
import { fbm } from '@wc3dev/render';
import {
  attribute,
  Discard,
  Fn,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
const facing = (): F => normalView.dot(positionViewDirection).abs().min(1);
/** From dark ember over orange to white gold. */
export const goldFire = (k: F): T.Node<'vec3'> =>
  mix(
    mix(vec3(0.16, 0.018, 0.002), vec3(1.15, 0.3, 0.03), smoothstep(0, 0.45, k)),
    vec3(2.1, 1.15, 0.32),
    smoothstep(0.45, 1, k),
  );
/** Light that also covers what is behind it. */
export function coverInk(side: T.Side = T.DoubleSide): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side, fog: false });
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  return m;
}
/** A blade of night with a burning edge, its fire torn off backwards. `aRun`: how much is left 0..1, heat, seed. */
export function crescentInk(): T.Material {
  const m = coverInk();
  const run = attribute<'vec4'>('aRun', 'vec4');
  m.colorNode = Fn(() => {
    // across 0 at the back .. 1 at the edge, along -1..1
    const v = uv().y;
    const u = uv().x.mul(2).sub(1);
    const torn = fbm(vec3(u.mul(5), v.mul(1.6).add(GU.uTime.mul(3.2)), run.z))
      .mul(0.5)
      .add(0.5);
    const points = smoothstep(1, 0.72, u.abs());
    const body = smoothstep(torn.mul(0.75), torn.mul(0.75).add(0.3), v)
      .mul(points)
      .mul(smoothstep(0, 0.35, run.x));
    const edge = smoothstep(0.84, 0.96, v);
    const k = edge.mul(0.9).add(smoothstep(0.35, 0, v.sub(0.42).abs()).mul(torn).mul(0.75));
    return vec4(goldFire(k).mul(body).mul(run.y).mul(k.add(0.12)), body.mul(0.9));
  })();
  return m;
}
/** An arc of fire that runs through its own length. `aRun`: head and tail 0..1, heat, seed. */
export function arcInk(): T.Material {
  const m = new T.MeshBasicNodeMaterial({ fog: false });
  const run = attribute<'vec4'>('aRun', 'vec4');
  m.colorNode = Fn(() => {
    const u = uv().x;
    const left = run.x.sub(u);
    const past = u.sub(run.y);
    const p = positionGeometry;
    const flow = fbm(vec3(u.mul(13).sub(GU.uTime.mul(5)), p.y.mul(3), p.z.mul(9).add(run.w)))
      .mul(0.5)
      .add(0.5);
    // it is pointed at the head and frays out at the tail
    const thin = smoothstep(0.22, 0, left).max(smoothstep(0.45, 0, past));
    Discard(
      left
        .lessThan(0)
        .or(past.lessThan(0))
        .or(facing().lessThan(thin.mul(0.75).add(flow.mul(0.42)).sub(0.12))),
    );
    const k = facing().mul(0.42).add(flow.mul(1.05)).sub(0.5);
    return vec4(goldFire(k).mul(run.z), 1);
  })();
  return m;
}
