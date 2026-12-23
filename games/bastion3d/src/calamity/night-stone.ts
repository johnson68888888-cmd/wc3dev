// What the fallen emperor's bodies, his sword and his shadows are made of: painted night whose violet stone holds
// light; awake black; burnt through from a wound outwards; and gone to ash, or not yet come together out of it.
import { snoise } from '@wc3dev/render';
import {
  float,
  mix,
  normalView,
  positionViewDirection,
  positionWorld,
  smoothstep,
  texture,
  type uniform,
  vec3,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
export type NightDial = ReturnType<typeof uniform<'float', number>>;
/** `glow` of his stone, `sun` 1 once he is awake, `hot` how much fire is in it, `gone` how much of it is ash 0..1. */
export interface Night {
  glow: F;
  sun?: F;
  hot?: F;
  gone?: NightDial;
  /** How far he is burnt 0..1, and where it began. */
  char?: NightDial;
  wound?: ReturnType<typeof uniform<'vec3', T.Vector3>>;
}
/** The way fire eats outwards from a wound: how black, and how hot, each place is. */
function burnt(char: NightDial, wound: NonNullable<Night['wound']>): { black: F; ember: T.Node<'vec3'> } {
  const grain = snoise(positionWorld.mul(0.55))
    .mul(0.1)
    .add(snoise(positionWorld.mul(1.7)).mul(0.04));
  const front = char.mul(1.35).sub(positionWorld.distance(wound).div(15)).add(grain);
  const black = smoothstep(0, 0.1, front);
  const line = smoothstep(0, 0.05, front).mul(smoothstep(0.2, 0.06, front));
  const breath = snoise(positionWorld.mul(0.5).sub(vec3(0, GU.uTime.mul(0.9), 0)))
    .mul(0.5)
    .add(0.5);
  const smoulder = black.mul(breath.mul(breath)).mul(0.07);
  return {
    black,
    ember: vec3(2.6, 0.85, 0.12)
      .mul(line)
      .add(vec3(0.9, 0.17, 0.015).mul(smoulder)),
  };
}
export function nightStone(src: T.MeshStandardMaterial, look: Night): T.Material {
  const { glow, sun = float(0), hot = float(0), gone, char, wound } = look;
  const m = new T.MeshStandardNodeMaterial();
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.4, side: T.DoubleSide });
  if (!map) return m;
  // told apart on a blurred picture: the grain of the paint would glitter
  const { r, g, b } = texture(map).bias(float(1.5)).rgb;
  const stone = smoothstep(0.03, 0.24, b.sub(g)).mul(smoothstep(0.05, 0.3, b.add(r).mul(0.5)));
  // he is black against a dark field: a line of light keeps his outline
  const graze = normalView.dot(positionViewDirection).abs().min(1).oneMinus();
  const rim = graze.mul(graze).mul(graze);
  const night = mix(vec3(0.5, 0.1, 1.15), vec3(1.5, 1.2, 2.4), glow.mul(0.35).min(1)).mul(stone);
  const day = mix(vec3(1.25, 0.34, 0.03), vec3(2.6, 1.7, 0.7), glow.mul(0.35).min(1)).mul(stone.mul(0.05));
  // awake he is black, and only his sword burns
  const paint = texture(map).rgb.mul(sun.mul(-0.66).add(1));
  const light = mix(night, day, sun)
    .mul(glow)
    .add(mix(vec3(0.16, 0.14, 0.3), vec3(0.17, 0.06, 0.015), sun).mul(rim))
    .add(vec3(1.9, 0.66, 0.1).mul(graze.mul(graze).add(0.09)).mul(hot));
  const b0 = char && wound ? burnt(char, wound) : undefined;
  m.colorNode = b0 ? mix(paint, vec3(0.012, 0.01, 0.01), b0.black) : paint;
  const lit = b0 ? light.mul(b0.black.oneMinus()).add(b0.ember) : light;
  m.emissiveNode = lit;
  if (!gone) return m;
  const eaten = snoise(positionWorld.mul(0.42))
    .mul(0.36)
    .add(snoise(positionWorld.mul(1.5)).mul(0.14))
    .add(0.5);
  const left = eaten.sub(gone.mul(1.12).sub(0.06));
  m.maskNode = left.greaterThan(0);
  // the fire that eats it runs ahead of the hole
  const edge = smoothstep(0.05, 0, left).mul(smoothstep(0, 0.04, gone));
  m.emissiveNode = lit.add(vec3(1.9, 0.6, 0.08).mul(edge));
  return m;
}
