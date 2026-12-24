// The painted skins of the court: stones and lamps of the painting burn with the wearer's power, a seam of light runs
// up a body that turns into another, and an image is only half there.
import { snoise } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  max,
  normalWorld,
  positionWorld,
  smoothstep,
  texture,
  type uniform,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

const GLEAM = [0.42, 0.3, 1.25] as const;
export type Seam = ReturnType<typeof uniform<'vec2', T.Vector2>>;
export interface Coat {
  /** What burns in the painting: its violet and blue stones, or its embers. */
  warm?: boolean;
  /** x: height of the seam in the world, y: +1 whole above it, -1 whole below, 0 whole. */
  seam?: Seam;
  ghost?: boolean;
  /** Colour of an image's own light. */
  gleam?: readonly [number, number, number];
}
export function coat(src: T.MeshStandardMaterial, power: T.Node<'float'>, how: Coat = {}): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial();
  Object.assign(m, {
    map: src.map,
    normalMap: src.normalMap,
    roughnessMap: src.roughnessMap,
    metalnessMap: src.metalnessMap,
  });
  m.normalScale.copy(src.normalScale);
  m.roughness = src.roughness;
  m.metalness = src.metalness;
  m.side = src.side;
  if (src.roughnessMap) m.roughnessNode = texture(src.roughnessMap).g.mul(src.roughness).max(0.34);
  if (!src.map) return m;
  const ink = texture(src.map);
  const stone = how.warm
    ? smoothstep(0.42, 0.72, ink.r.sub(ink.b.mul(1.2))).mul(smoothstep(0.5, 0.85, ink.r))
    : smoothstep(0.14, 0.4, ink.b.sub(ink.r.mul(0.92))).mul(smoothstep(0.25, 0.6, max(ink.b, ink.g)));
  let light: T.Node<'vec3'> = ink.rgb.mul(stone).mul(power).mul(GU.uNight.mul(0.9).add(0.6));
  if (how.ghost) {
    const eye = positionWorld.sub(cameraPosition).normalize();
    const rim = normalWorld.dot(eye).abs().min(1).oneMinus();
    m.transparent = true;
    m.opacityNode = rim.mul(0.5).add(0.36);
    light = light.add(vec3(...(how.gleam ?? GLEAM)).mul(rim.mul(rim).mul(1.1).add(0.1)));
  }
  if (how.seam) {
    const cell = positionWorld.mul(2.6);
    const off = positionWorld.y
      .sub(how.seam.x)
      .add(snoise(cell).mul(0.34))
      .add(snoise(cell.mul(3.1)).mul(0.1))
      .toVar();
    const { y: side } = how.seam;
    m.maskNode = side.equal(0).or(off.mul(side).greaterThan(0));
    const near = off.abs().mul(-5).exp().mul(side.abs());
    light = light.add(vec3(1.5, 1, 2.6).mul(near).mul(1.6));
  }
  m.emissiveNode = light;
  return m;
}
/** The same for a flock, whose heat comes with every piece. */
export const flockCoat = (src: T.MeshStandardMaterial, ghost = false): T.MeshStandardNodeMaterial =>
  coat(src, attribute<'vec2'>('aFire', 'vec2').x, { ghost });
