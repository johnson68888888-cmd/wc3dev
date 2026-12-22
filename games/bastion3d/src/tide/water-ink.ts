// The look of the court's water: dark teal in the mass, clear green where it is thin, foam where it tears.
import { fbm, snoise, sstep } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  Discard,
  Fn,
  float,
  mix,
  normalLocal,
  normalWorld,
  positionLocal,
  positionWorld,
  smoothstep,
  type uniform,
  uniformArray,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
const day = (): F => mix(float(1), float(0.4), GU.uNight);
const CLEAR = [0.03, 0.17, 0.19] as const;
const FOAM = [0.44, 0.53, 0.54] as const;

/** Six dents: the way each blow came from (unit xz) and its strength now. */
export const DENTS = 6;
export function veilSkin(
  time: F,
  dents: T.Vector4[],
  life: ReturnType<typeof uniform<'vec2', T.Vector2>>,
): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  const list = uniformArray<'vec4'>(dents, 'vec4');
  const n = normalLocal;
  const push = Fn(() => {
    const sum = float(0).toVar();
    for (let k = 0; k < DENTS; k++) {
      const d = list.element(k);
      const near = n.dot(d.xyz).max(0).pow(26);
      sum.addAssign(near.mul(d.w));
    }
    return sum;
  })();
  const wave = snoise(vec3(positionLocal.mul(2.2)).add(vec3(0, time.mul(-0.9), 0))).mul(0.05);
  // it climbs from the ground: what is above the water line is not there yet
  m.positionNode = positionLocal.add(n.mul(wave.sub(push.mul(0.34))));
  const hit = push.toVarying();
  const tall = positionLocal.y.toVarying();
  m.colorNode = Fn(() => {
    const p = positionWorld;
    const run = fbm(vec3(p.x.mul(0.8), p.y.mul(0.55).add(time.mul(1.5)), p.z.mul(0.8)));
    const fine = snoise(vec3(p.x.mul(3), p.y.mul(1.3).add(time.mul(3.2)), p.z.mul(3)));
    Discard(tall.add(run.mul(0.16)).greaterThan(life.x));
    const view = cameraPosition.sub(p).normalize();
    const rim = normalWorld.dot(view).abs().oneMinus();
    const streak = snoise(vec3(p.x.mul(5.5), p.y.mul(0.5).add(time.mul(2.4)), p.z.mul(5.5)));
    const fall = smoothstep(0.02, 0.6, run.mul(0.8).add(fine.mul(0.25)).add(streak.mul(0.4)));
    const lip = sstep(0.16, 0.02, life.x.sub(tall).add(run.mul(0.16)));
    const foam = smoothstep(0.5, 0.95, fall.mul(0.8).add(hit.mul(0.8)).add(lip).add(rim.mul(0.3)));
    const a = rim.pow(2.4).mul(0.36).add(fall.mul(0.34)).add(foam.mul(0.45)).add(0.03).clamp(0, 0.9).mul(life.y);
    const c = mix(vec3(0.02, 0.16, 0.2), vec3(...CLEAR).mul(1.3), rim).add(vec3(...FOAM).mul(foam.mul(0.8)));
    return vec4(c.mul(day()).mul(a), a);
  })();
  return m;
}

/** Water that hangs in sheets from basins and spouts: `aRun` x is metres fallen, y the place across, z a seed. */
export function fallSkin(time: F): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  const run = attribute<'vec4'>('aRun', 'vec4');
  m.colorNode = Fn(() => {
    const y = run.x.mul(1.1).sub(time.mul(3.4));
    const broad = fbm(vec3(run.y.mul(2.2), y.mul(0.5), run.z));
    const fine = snoise(vec3(run.y.mul(9), y.mul(1.2), run.z));
    const strand = smoothstep(-0.25, 0.55, broad.add(fine.mul(0.45)).add(0.12));
    // torn into strings the farther it has fallen
    const u = run.x.div(run.w).clamp(0, 1);
    const a = strand
      .mul(mix(float(0.8), float(0.5), u))
      .mul(smoothstep(1, 0.9, u))
      .mul(smoothstep(0, 0.02, u));
    const foam = smoothstep(0.35, 0.9, strand.mul(0.6).add(u.mul(0.35)).add(fine.mul(0.2)));
    const c = mix(vec3(0.01, 0.045, 0.05), vec3(...FOAM).mul(0.8), foam);
    return vec4(c.mul(day()).mul(a), a);
  })();
  return m;
}
/** Still water in a basin: ripples run out from where it is fed. */
export function poolSkin(time: F): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const run = attribute<'vec4'>('aRun', 'vec4');
  m.colorNode = Fn(() => {
    const d = run.xy.length();
    const n = snoise(vec3(run.xy.mul(3.2), time.mul(0.6).add(run.z)));
    const ring = d.mul(16).sub(time.mul(5)).add(n.mul(1.2)).sin();
    const view = cameraPosition.sub(positionWorld).normalize();
    const sky = view.y.abs().oneMinus().pow(2);
    const c = mix(
      vec3(0.005, 0.028, 0.032),
      vec3(0.016, 0.068, 0.074),
      ring.mul(0.25).add(n.mul(0.3)).add(0.4).clamp(0, 1),
    )
      .add(vec3(0.17, 0.22, 0.24).mul(sky))
      .add(
        smoothstep(0.9, 1, ring.add(n.mul(0.35)))
          .mul(sstep(0.9, 0.2, d))
          .mul(0.16),
      );
    return vec4(c.mul(day()), 0.86);
  })();
  return m;
}
