// The ruby and the metal inlays live in bind space. Polished ridges reflect the sky as the skinned normal turns.
import {
  abs,
  attribute,
  dot,
  float,
  max,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  reflectVector,
  sin,
  smoothstep,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';
import { FATHER } from '../data/father.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { GU } from './uniforms.ts';

type V = Node<'vec3'>;
type F = Node<'float'>;
type Finish = { pigment: V; metal: F; rough: F; glow: V };
const p = positionGeometry;
const y = p.y;
const x = abs(p.x);
const rel = p.sub(vec3(...FATHER.ruby.center));
const jewelDistance = abs(rel.x).div(0.059).add(abs(rel.y).div(0.096));

function materials(rgb: V, mr: V) {
  const front = smoothstep(0.14, 0.25, p.z);
  const chest = front
    .mul(smoothstep(1.33, 1.54, y))
    .mul(smoothstep(1.76, 1.84, y).oneMinus())
    .mul(smoothstep(0.2, 0.265, x).oneMinus());
  const cuff = smoothstep(0.28, 0.43, x)
    .mul(front)
    .mul(smoothstep(1.06, 1.18, y))
    .mul(smoothstep(1.37, 1.51, y).oneMinus());
  const horn = smoothstep(1.86, 2.04, y)
    .mul(smoothstep(0.047, 0.14, x))
    .mul(smoothstep(0.245, 0.38, x).oneMinus());
  const face = smoothstep(1.755, 1.84, y)
    .mul(smoothstep(2, 2.075, y).oneMinus())
    .mul(smoothstep(0.058, 0.12, x).oneMinus())
    .mul(front);
  const inset = smoothstep(0.31, 0.346, p.z).mul(smoothstep(1.54, 2.04, jewelDistance).oneMinus());
  const ruby = smoothstep(0.036, 0.14, rgb.r.sub(max(rgb.g, rgb.b).mul(1.5))).mul(inset);
  const dark = smoothstep(0.18, 0.45, rgb.g).oneMinus();
  const plate = max(chest, max(cuff, horn).mul(dark));
  const trim = smoothstep(0.38, 0.72, mr.b)
    .mul(smoothstep(0.69, 0.9, mr.g).oneMinus())
    .mul(face.oneMinus());
  const brass = max(trim, inset).mul(ruby.oneMinus());
  const alloy = max(brass, plate).mul(ruby.oneMinus());
  return { ruby, alloy, brass, face };
}

// Broad reflected sky, a thin horizon and a warm softbox. Keep the underside dark enough to show the silhouette.
function polish(pigment: V, metal: F, rough: F): V {
  const ray = reflectVector;
  const sky = smoothstep(-0.06, 0.34, ray.y);
  const horizon = abs(ray.y.sub(0.22)).mul(8).oneMinus().saturate().pow(2);
  const strip = abs(dot(ray, vec3(0.85, 0.24, -0.47)).sub(0.28))
    .mul(9)
    .oneMinus()
    .saturate()
    .pow(2);
  const key = max(dot(ray, vec3(-0.43, 0.76, 0.486)), 0).pow(36);
  const rim = abs(dot(normalView, positionViewDirection)).oneMinus().saturate().pow(3);
  const cold = vec3(0.49, 0.69, 1).mul(sky.mul(0.25).add(horizon.mul(1.16)).add(rim.mul(0.76)));
  const warm = vec3(1, 0.76, 0.46).mul(key.mul(3.83).add(strip.mul(0.84)));
  const tint = pigment.sqrt().mul(0.84).add(0.16);
  return cold.add(warm).mul(tint).mul(rough.oneMinus().pow(2)).mul(metal).mul(GU.uNight.mul(-0.43).add(1));
}
function heart(rgb: V, ruby: F): V {
  const anim = attribute<'vec4'>('aAnim', 'vec4');
  const live = anim.y.equal(ANIM.die).select(0, 1);
  const cast = anim.y.equal(ANIM.attack).or(anim.y.greaterThan(ANIM.idle));
  const peak = smoothstep(0.01, 0.28, abs(anim.z.sub(FATHER.contact))).oneMinus();
  const strength = sin(GU.uTime.mul(4.6))
    .mul(0.18)
    .add(0.97)
    .add(cast.select(peak.mul(1.47), 0));
  const centre = smoothstep(0.02, 0.45, jewelDistance).oneMinus();
  const core = vec3(3.06, 0.44, 0.164).mul(centre.pow(2));
  const facets = vec3(1.78, 0.014, 0.024).mul(rgb.r.pow(2).add(0.042));
  const spill = vec3(0.119, 0.002, 0.004)
    .mul(smoothstep(0.4, 1.84, jewelDistance).oneMinus())
    .mul(smoothstep(0.26, 0.354, p.z));
  return core.add(facets).mul(ruby).add(spill).mul(strength).mul(live);
}
export function fatherFinish(rgb: V, mr: V): Finish {
  const { ruby, alloy, brass, face } = materials(rgb, mr);
  const ivory = smoothstep(0.09, 0.43, rgb.g);
  const natural = rgb.mul(mix(vec3(0.82, 0.84, 1.04), vec3(0.86, 0.81, 0.75), ivory));
  const pale = mix(natural, rgb.mul(vec3(0.72, 0.8, 0.91)), face);
  const steel = rgb.sqrt().mul(vec3(0.69, 0.8, 0.96));
  const bronze = rgb.sqrt().mul(vec3(1.22, 0.69, 0.24));
  const enamel = mix(pale, rgb.mul(vec3(0.52, 0.065, 0.19)), ruby);
  const pigment = mix(enamel, mix(steel, bronze, brass), alloy);
  const matte = mr.g.mul(0.67).add(0.19).clamp(0.52, 0.91);
  const wear = mr.r.sub(0.5).abs().mul(0.29);
  const gloss = mr.g.mul(0.156).add(0.109).add(wear).clamp(0.135, 0.39);
  const metal = mix(mr.b.mul(0.16), mr.b.mul(0.12).add(0.84), alloy).mul(ruby.oneMinus());
  const rough = mix(mix(matte, gloss, alloy), float(0.18), ruby);
  return { pigment, metal, rough, glow: polish(pigment, metal, rough).add(heart(rgb, ruby)) };
}
