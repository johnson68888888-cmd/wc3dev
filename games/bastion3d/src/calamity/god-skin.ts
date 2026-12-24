// What the god-body is made of: white steel with cold light in its seams on one side, bone over embers on the other,
// one heart between them that lights both, and an eye of each.
import { fbm, snoise } from '@wc3dev/render';
import {
  float,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';
import { ironGlow } from './iron-works.ts';

type F = T.Node<'float'>;
type GodDial = ReturnType<typeof uniform<'float', number>>;
/** `beat` 0..1.5: the stroke of his heart; `rage` 0..1: how far the bone has the better of him; `lit` 0..1: life. */
export interface GodDials {
  beat: GodDial;
  rage: GodDial;
  lit: GodDial;
  /** How hot his steel is, 0..1. */
  hot: GodDial;
}
export const godDials = (): GodDials => ({ beat: uniform(0), rage: uniform(0), lit: uniform(1), hot: uniform(0) });
/** Metres of the model as it was bound. */
const HEART = [1.36, 10.19, -0.16] as const;
const EYES = { x: 1, y: 12.38, middle: -0.165, out: 0.265 } as const;

/** Slits that rise outwards, nothing beyond them; blue on his right, red on his left. */
function eyes(): T.Node<'vec3'> {
  const p = positionGeometry;
  const off = p.z.sub(EYES.middle);
  const out = off.abs().sub(EYES.out);
  const slit = vec2(out.div(0.21), p.y.sub(EYES.y).sub(out.mul(0.62)).div(0.085)).length();
  const on = smoothstep(1.2, 0.5, slit).mul(smoothstep(0.3, 0.5, p.x));
  return mix(vec3(3.2, 0.22, 0.08), vec3(0.5, 1.7, 3.4), smoothstep(-0.02, 0.02, off)).mul(on);
}
/** Cold light in the blue of the steel, with a pulse that runs from the heart outwards. */
function current(blue: F, beat: F): T.Node<'vec3'> {
  const far = positionGeometry.distance(vec3(...HEART));
  const run = far.mul(0.75).sub(GU.uTime.mul(3.4)).sin().mul(0.5).add(0.5);
  return vec3(0.09, 0.5, 1.15)
    .mul(blue)
    .mul(run.mul(run).mul(0.55).add(0.35).add(beat.mul(0.5)));
}
/** Hottest about the heart, nearly dark at hands and feet, scale over all of it. */
function redHot(own: T.Node<'vec3'>, p: T.Node<'vec3'>, from: F, hot: F): T.Node<'vec3'> {
  const scale = snoise(p.mul(0.9))
    .mul(0.22)
    .add(snoise(p.mul(3.1)).mul(0.14));
  const spread = smoothstep(9.5, 0.5, from).mul(0.95).add(0.12).add(scale);
  const lum = own.dot(vec3(0.3, 0.5, 0.2));
  return ironGlow(hot.mul(spread).max(0)).mul(lum.mul(1.3).add(0.18)).mul(0.75);
}
export function godSkin(src: T.MeshStandardMaterial, d: GodDials): T.Material {
  const m = new T.MeshStandardNodeMaterial();
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.4, side: T.DoubleSide });
  if (!map) return m;
  const p = positionGeometry;
  const own = texture(map).rgb;
  // told apart on a blurred picture: the grain of the paint would glitter
  const { r, g, b } = texture(map).bias(float(2)).rgb;
  const blue = smoothstep(0.04, 0.22, b.sub(r));
  const red = smoothstep(0.06, 0.24, r.sub(g.max(b).mul(1.35)));
  const bone = smoothstep(0.4, -0.6, p.z);
  // the fire under the bone breathes with the heart
  const deep = fbm(p.mul(0.75).sub(vec3(0, GU.uTime.mul(0.35), 0)))
    .mul(0.5)
    .add(0.5);
  const ember = red.mul(bone).mul(deep.mul(0.75).add(0.1).add(d.beat.mul(0.4)).add(d.rage.mul(0.3)));
  const from = p.sub(vec3(...HEART)).length();
  const heart = smoothstep(1.25, 0.7, from).mul(smoothstep(0.02, 0.2, b.sub(g).abs().max(r.sub(g).abs())));
  const stone = mix(
    vec3(0.25, 0.75, 1.9),
    vec3(2.8, 0.42, 0.12),
    smoothstep(-0.25, 0.5, d.rage.add(d.beat.mul(0.45)).sub(p.z.mul(0.25))),
  );
  // what the heart throws on the ribs round it
  const near = smoothstep(3.6, 0.8, from).mul(0.12);
  const graze = normalView.dot(positionViewDirection).abs().min(1).oneMinus();
  const rim = mix(vec3(0.16, 0.24, 0.36), vec3(0.4, 0.1, 0.03), bone).mul(graze.mul(graze).mul(graze));
  const steel = bone.oneMinus();
  // red hot it has hardly any paint left to catch the light
  m.colorNode = own.mul(smoothstep(0, 0.22, d.hot).mul(steel).mul(0.84).oneMinus());
  m.emissiveNode = current(blue.mul(steel.mul(0.8).add(0.2)), d.beat)
    .add(ironGlow(ember).mul(0.8))
    .add(stone.mul(heart.mul(d.beat.mul(1.1).add(0.35)).add(near.mul(d.beat.mul(0.7).add(0.12)))))
    .add(eyes())
    .mul(d.lit)
    .add(redHot(own, p, from, d.hot).mul(steel))
    .add(rim)
    .add(own.mul(0.07));
  return m;
}
