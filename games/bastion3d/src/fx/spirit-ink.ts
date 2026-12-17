// The stationary guardian occupies the static part of the ribbon buffers. Only its transform changes during combat.
import {
  attribute,
  cameraPosition,
  dot,
  materialColor,
  positionGeometry,
  select,
  sin,
  uniform,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';

// Ordinary strokes have nonnegative opacity. The guardian stores its local normal and a signed fade instead.
export const SPIRIT_TAG = -8;
const pose = uniform(new T.Matrix4());
const light = uniform(new T.Vector3());
export function lightSpirit(matrix: T.Matrix4, strength: number, time: number): void {
  pose.value.copy(matrix);
  light.value.set(strength, time, 0);
}
export function strokeMaterial(): T.MeshBasicNodeMaterial {
  const mat = new T.MeshBasicNodeMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, fog: false });
  mat.forceSinglePass = true;
  const ink = attribute('color', 'vec4');
  const spirit = ink.w.lessThan(-4);
  const world = pose.mul(vec4(positionGeometry, 1)).xyz;
  mat.positionNode = select(spirit, world, positionGeometry);
  const normal = pose.mul(vec4(ink.xyz, 0)).xyz.normalize();
  const face = dot(normal, cameraPosition.sub(world).normalize());
  const rim = face.abs().oneMinus().max(0).pow(2.9);
  const high = positionGeometry.y;
  const flow = sin(
    high
      .mul(11)
      .sub(light.y.mul(1.32))
      .add(sin(positionGeometry.x.mul(17))),
  )
    .mul(0.5)
    .add(0.5);
  const ice = normal.y.mul(0.4).add(0.49).add(normal.x.mul(0.18)).max(0).pow(2);
  const blue = vec3(0.005, 0.018, 0.072).add(vec3(0.045, 0.25, 0.44).mul(ice));
  const tint = blue.add(vec3(0.085, 0.84, 1.51).mul(rim.add(flow.pow(5).mul(0.13))));
  const alpha = ink.w.sub(SPIRIT_TAG).mul(light.x).mul(rim.mul(0.38).add(0.55)).mul(face.smoothstep(-0.08, 0.04));
  const pigment = varying(select(spirit, vec4(tint, alpha), ink));
  mat.colorNode = vec4(pigment.rgb.mul(materialColor.rgb), pigment.a);
  return mat;
}
