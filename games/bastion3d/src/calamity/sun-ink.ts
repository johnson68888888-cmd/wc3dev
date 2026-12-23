// The fire of the eclipsed god's sword as materials: along an edge, along a leaping arc, and round a blade.
import { fbm, snoise } from '@wc3dev/render';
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
/** The fire round a blade, streaming from the hilt over the point. */
export function sheathInk(burn: F): T.Material {
  const m = coverInk(T.FrontSide);
  m.colorNode = Fn(() => {
    const v = uv().y;
    const p = positionGeometry;
    const flow = fbm(vec3(p.x.mul(1.3), p.y.mul(0.3).sub(GU.uTime.mul(3.4)), p.z.mul(1.7)))
      .mul(0.5)
      .add(0.5);
    const fine = snoise(vec3(p.x.mul(3.1), p.y.mul(0.8).sub(GU.uTime.mul(7)), p.z.mul(3.4)));
    const open = facing().oneMinus();
    const ends = smoothstep(0, 0.35, v);
    // the sword is seen through its middle; past the point the fire closes
    const past = smoothstep(0.55, 0.72, v);
    const ring = smoothstep(0.05, 0.4, open).mul(smoothstep(0.95, 0.55, open));
    const lick = flow.add(fine.mul(0.3)).sub(v.mul(v).mul(0.45));
    const there = ring
      .max(past.mul(facing()))
      .mul(smoothstep(0.28, 0.56, lick))
      .mul(ends)
      .mul(burn);
    return vec4(goldFire(lick.mul(1.15).sub(0.22)).mul(there), there.mul(0.35));
  })();
  return m;
}
/** A sword drunk with fire: black, its outline and its hollows glowing. */
export function brandInk(src: T.MeshStandardMaterial, heat: F): T.Material {
  const m = new T.MeshStandardNodeMaterial();
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.5 });
  m.colorNode = vec3(0.02, 0.016, 0.018);
  const open = facing().oneMinus();
  m.emissiveNode = vec3(1.7, 0.62, 0.1).mul(open.mul(open).add(0.05)).mul(heat);
  return m;
}
