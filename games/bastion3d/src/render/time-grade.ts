// The existing grade closes to cold silver, then offsets triangular slivers for the instant of impact.
import {
  abs,
  atan,
  cos,
  dot,
  exp,
  float,
  floor,
  fract,
  If,
  mix,
  screenUV,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { type Node, type TextureNode, Vector4 } from 'three/webgpu';

type V3 = Node<'vec3'>;
export const timeLens = uniform(new Vector4(0.5, 0.5, 0, 0));
const luma = vec3(0.213, 0.715, 0.072);

export function timeGrade(rgb: V3, scene: TextureNode): V3 {
  const out = rgb.toVar();
  const amount = timeLens.z;
  const split = timeLens.w;
  If(amount.greaterThan(0.001), () => {
    const diff = screenUV.sub(timeLens.xy);
    const p = diff.mul(vec2(1.62, 1));
    const r = p.length();
    const light = dot(rgb, luma);
    const warmth = rgb.r.sub(rgb.b.mul(1.13));
    const colour = smoothstep(0.13, 0.89, warmth).mul(smoothstep(0.14, 0.95, light));
    const focus = exp(r.mul(-3.64));
    const cold = vec3(0.45, 0.68, 0.97).mul(light).mul(focus.mul(0.86).add(0.32));
    const silver = cold.add(vec3(0.003, 0.006, 0.02));
    out.assign(mix(rgb, mix(silver, rgb.mul(1.1), colour), amount));
    If(split.greaterThan(0.001), () => {
      // Offset the scene only during the break. Explicit mip 0 keeps derivatives out of the branch.
      const sector = atan(p.y, p.x).mul(2.546479).add(r.mul(0.121)).add(0.47);
      const id = floor(sector);
      const side = sin(id.mul(78.13));
      const slice = abs(fract(sector).sub(0.5));
      const offset = vec2(side, cos(id.mul(125.45)))
        .mul(split)
        .mul(0.018);
      const uv = screenUV.add(offset).clamp(0.001, 0.999);
      const echo = scene.sample(uv).level(float(0)).rgb;
      const rim = exp(slice.sub(0.5).mul(r.add(0.08)).mul(288));
      const shade = dot(echo, luma)
        .mul(vec3(0.78, 0.92, 1.27))
        .mul(side.mul(0.42).add(1.23));
      const mixIn = smoothstep(0.033, 0.14, r).mul(colour.oneMinus()).mul(split);
      const cuts = rim.mul(exp(r.mul(-4.1))).mul(split);
      out.assign(mix(out, shade, mixIn.mul(0.86)).add(vec3(2.51, 2.12, 1.76).mul(cuts)));
    });
  });
  return out;
}
