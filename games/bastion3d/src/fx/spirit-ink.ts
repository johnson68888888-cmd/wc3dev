// One palette for the guardian and its sword. Unskinned strokes share the pipeline with zero weights.
import { RibbonStream } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  dot,
  materialColor,
  positionGeometry,
  select,
  sin,
  uniform,
  uniformArray,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';

import { RIG_JOINTS } from '../data/hero-glb.ts';

export const ribbons = new RibbonStream(7168);

// Ordinary strokes have nonnegative opacity. The guardian stores its local normal and a signed fade instead.
export const SPIRIT_TAG = -8;
export const palette = Array.from({ length: RIG_JOINTS + 1 }, () => new T.Matrix4());
const joints = uniformArray<'mat4'>(palette, 'mat4');
const light = uniform(new T.Vector3());
export function lightSpirit(strength: number, time: number, sword: number): void {
  light.value.set(strength, time, sword);
}
export function strokeMaterial(): T.MeshBasicNodeMaterial {
  const mat = new T.MeshBasicNodeMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, fog: false });
  mat.forceSinglePass = true;
  const { position, color: ink } = ribbons.vertex();
  const spirit = ink.w.lessThan(-4);
  // Each component encodes joint index + half of its skin weight.
  const binds = attribute('joints', 'vec4');
  const ids = binds.floor();
  const w = binds.fract().mul(2);
  const pose = joints
    .element(ids.x.toUint())
    .mul(w.x)
    .add(joints.element(ids.y.toUint()).mul(w.y))
    .add(joints.element(ids.z.toUint()).mul(w.z))
    .add(joints.element(ids.w.toUint()).mul(w.w));
  const world = pose.mul(vec4(positionGeometry, 1)).xyz;
  mat.positionNode = select(spirit, world, position);
  const normal = pose.mul(vec4(ink.xyz, 0)).xyz.normalize();
  const face = dot(normal, cameraPosition.sub(world).normalize());
  const rim = face.abs().oneMinus().max(0).pow(2.9);
  const high = positionGeometry.y;
  const flow = sin(
    high
      .mul(11)

      .add(sin(positionGeometry.x.mul(17))),
  )
    .mul(0.5)
    .add(0.5);
  const ice = normal.y.mul(0.4).add(0.49).add(normal.x.mul(0.18)).max(0).pow(2);
  const blue = vec3(0.005, 0.018, 0.072).add(vec3(0.045, 0.25, 0.44).mul(ice));
  const tint = blue.add(vec3(0.085, 0.84, 1.51).mul(rim.add(flow.pow(5).mul(0.044))));
  const blade = ids.x.equal(RIG_JOINTS);
  const reveal = select(blade, light.z, ink.w.sub(SPIRIT_TAG));
  const alpha = reveal.mul(light.x).mul(rim.mul(0.38).add(0.55)).mul(face.smoothstep(-0.08, 0.04));
  const pigment = varying(select(spirit, vec4(select(blade, tint.add(vec3(0.018, 0.31, 0.66)), tint), alpha), ink));
  pigment.setInterpolation('perspective', 'centroid');
  mat.colorNode = vec4(pigment.rgb.clamp(0, 8).mul(materialColor.rgb), pigment.a.clamp(0, 1));
  return mat;
}
