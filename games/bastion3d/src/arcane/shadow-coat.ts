// A shape of shadow with the night sky inside it: dark, sharp against the light, its hem running out into smoke. For
// the moment of a blow it is itself again, in its true colours.
import { fbm, snoise, sstep } from '@wc3dev/render';
import {
  cameraPosition,
  mix,
  normalWorld,
  positionGeometry,
  positionWorld,
  smoothstep,
  texture,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import type { Dial } from '../sky/cosmos-ink.ts';

/** The colour of its edge and of the clouds in it. */
export type Glow = readonly [number, number, number];
const TALL = 7;
/** `veil`: height of its feet, 0..1 of it there, 0..1 of its true colours, seconds. */
export function shadowCoat(
  src: T.MeshStandardMaterial,
  power: T.Node<'float'>,
  veil: Dial,
  glow: Glow,
): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial();
  m.normalMap = src.normalMap;
  m.normalScale.copy(src.normalScale);
  m.side = src.side;
  const ink = src.map ? texture(src.map).rgb : vec3(0.5);
  const tint = vec3(...glow);
  const grey = ink.dot(vec3(0.3, 0.55, 0.15));
  const real = veil.z;
  const eye = positionWorld.sub(cameraPosition).normalize();
  const rim = normalWorld.dot(eye).abs().min(1).oneMinus();
  const own = positionGeometry;
  const cloud = fbm(own.mul(3.2).add(vec3(0, veil.w.mul(-0.12), 0)))
    .mul(0.5)
    .add(0.5);
  const blink = snoise(own.mul(4).add(vec3(veil.w.mul(0.6))))
    .mul(0.5)
    .add(0.6);
  const star = smoothstep(0.7, 0.88, snoise(own.mul(34))).mul(blink);
  const night = tint.mul(grey.mul(0.09).add(0.012));
  m.colorNode = mix(night, ink, real);
  m.roughness = 0.82;
  m.metalness = 0;
  const edge = tint.mul(rim.pow(3.4).mul(1.25)).add(vec3(1, 1, 1.15).mul(rim.pow(9).mul(0.7)));
  // its features stay readable as lines of light, not as a flat blot
  const drawn = tint.mul(smoothstep(0.45, 0.95, grey).mul(0.13));
  const sky = tint.mul(cloud.pow(4).mul(0.3)).add(vec3(1.3, 1.25, 1.6).mul(star).mul(1.1));
  const shade = edge.add(drawn).add(sky);
  const lit = mix(shade, edge.mul(0.4).add(ink.mul(0.22)), real).mul(power.mul(0.4).add(0.5));
  // it comes and goes in tatters, and has no feet: below the knee it is smoke
  const up = positionWorld.y.sub(veil.x);
  const wisp = snoise(vec3(positionWorld.xz.mul(2.4), up.mul(1.1).sub(veil.w.mul(1.3))))
    .mul(0.5)
    .add(0.5);
  const hem = up.sub(wisp.mul(1.15).add(0.12));
  const here = veil.y.mul(1.7).sub(up.div(TALL).mul(0.6)).sub(wisp);
  const left = hem.min(here.mul(2));
  m.maskNode = left.greaterThan(0);
  m.emissiveNode = lit.add(tint.mul(sstep(0.22, 0, left)).mul(1.5));
  return m;
}
