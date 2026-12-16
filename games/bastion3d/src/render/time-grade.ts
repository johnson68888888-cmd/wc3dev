// Reconstruct the visible surface from depth, so the clock ends at the same world-space boundary at every zoom.
import {
  abs,
  atan,
  cos,
  dot,
  exp,
  float,
  floor,
  fract,
  getViewPosition,
  If,
  mix,
  screenUV,
  sin,
  smoothstep,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import { Matrix4, type Node, type TextureNode, Vector4 } from 'three/webgpu';
import { KNELL } from '../data/father.ts';

type V3 = Node<'vec3'>;
export const timeLens = uniform(new Vector4());
export const timeClip = uniform(new Matrix4());
export const timeGround = uniform(0);
const luma = vec3(0.213, 0.715, 0.072);

export function timeGrade(rgb: V3, scene: TextureNode, depth: TextureNode): V3 {
  const out = rgb.toVar();
  const amount = timeLens.z;
  const split = timeLens.w;
  If(amount.greaterThan(0.001), () => {
    const world = getViewPosition(screenUV, depth.r, timeClip);
    const p = world.xz.sub(timeLens.xy).div(KNELL.skill.radius);
    const r = p.length();
    const mask = smoothstep(0.96, 1, r).oneMinus().mul(amount);
    const light = dot(rgb, luma);
    const warmth = rgb.r.sub(rgb.b.mul(1.13));
    const colour = smoothstep(0.13, 0.89, warmth).mul(smoothstep(0.14, 0.95, light));
    const raised = smoothstep(0.12, 1.36, world.y.sub(timeGround));
    const steel = vec3(0.49, 0.73, 1).mul(light.mul(raised.mul(0.84).add(0.88)).add(raised.mul(0.093).add(0.012)));
    const rim = abs(r.sub(0.968));
    const glint = vec3(1.47, 0.86, 0.29).mul(exp(rim.mul(-171)));
    const haze = vec3(0.32, 0.76, 1.28)
      .mul(exp(rim.mul(-19)))
      .mul(0.21);
    out.assign(mix(rgb, mix(steel, rgb.mul(1.1), colour).add(haze).add(glint), mask));
    If(split.greaterThan(0.001).and(r.lessThan(1)), () => {
      // Sector boundaries follow the terrain. Only samples inside the field receive the fracture.
      const sector = atan(p.y, p.x).mul(2.546479).add(r.mul(0.121)).add(0.47);
      const id = floor(sector);
      const side = sin(id.mul(78.13));
      const slice = abs(fract(sector).sub(0.5));
      const offset = vec2(side, cos(id.mul(125.45)))
        .mul(split)
        .mul(0.012);
      const echo = scene.sample(screenUV.add(offset).clamp(0.001, 0.999)).level(float(0)).rgb;
      const seam = exp(slice.sub(0.5).mul(r.add(0.08)).mul(78));
      const shade = dot(echo, luma)
        .mul(vec3(0.78, 0.92, 1.27))
        .mul(side.mul(0.42).add(1.23));
      const mixIn = smoothstep(0.07, 0.29, r).mul(colour.oneMinus()).mul(split).mul(mask);
      const cuts = seam.mul(r.mul(-1.3).exp()).mul(split).mul(mask);
      out.assign(mix(out, shade, mixIn.mul(0.86)).add(vec3(2.51, 2.12, 1.76).mul(cuts)));
    });
  });
  return out;
}
