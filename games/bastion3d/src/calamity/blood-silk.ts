// What the widow, her umbrella and her court are made of: the art's own paint, white silk that drinks blood
// from the hem upwards, membranes with blood moving in them, and a carpet of it on her stairs.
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
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';
import type { BloodDial } from './blood-ink.ts';
import { ownPosition } from './lens-ink.ts';

type F = T.Node<'float'>;
type V = T.Node<'vec3'>;
/** `foot`: height of the ground she stands on; `dye` 0..1 how far up the blood has climbed; `gone` 0..1 how much of
 *  her has run away; `flow` how strongly it moves in what is red. */
export interface SilkDials {
  foot?: BloodDial;
  dye?: BloodDial;
  gone?: BloodDial;
  flow?: BloodDial;
  /** How bright her eyes are; for the second form only. */
  eyes?: BloodDial;
}
/** Metres of the second form as it was bound: her two eyes, up and to her right. */
const EYES = [
  [18.36, 0.6],
  [18.45, -0.11],
] as const;
/** Slits of light in the paint of her eyes, and nothing outside them. */
function eyeLight(glow: F): V {
  const p = positionGeometry;
  const slits = EYES.map(([up, aside]) => {
    const off = vec2(p.z.sub(aside).div(0.19), p.y.sub(up).div(0.062)).length();
    return smoothstep(1, 0.35, off).add(smoothstep(2.4, 0.6, off).mul(0.1));
  });
  return vec3(2.6, 0.1, 0.13)
    .mul(slits[0].add(slits[1]))
    .mul(smoothstep(0.02, 0.1, p.x))
    .mul(smoothstep(0.9, 0.6, p.x))
    .mul(glow);
}
/** Metres the dress is high, to the crown of her head. */
const TALL = 21;
export function bloodSilk(src: T.MeshStandardMaterial, { foot, dye, gone, flow, eyes }: SilkDials): T.Material {
  const m = new T.MeshStandardNodeMaterial();
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.4, side: T.DoubleSide });
  if (!map) return m;
  const own = texture(map).rgb;
  const graze = normalView.dot(positionViewDirection).abs().min(1).oneMinus();
  const red = smoothstep(0.05, 0.3, own.r.sub(own.g));
  let paint: V = own;
  let light: V = own.mul(0.07).add(vec3(0.24, 0.006, 0.014).mul(graze.mul(graze).mul(graze)).mul(red.add(0.08)));
  if (flow) {
    // broad and soft, like something breathing behind a curtain: never lines, which would look like cracks
    const run = snoise(ownPosition.mul(0.2).sub(vec3(0, GU.uTime.mul(0.55), 0)));
    const swell = smoothstep(-0.5, 0.9, run);
    light = light.add(vec3(0.42, 0.003, 0.009).mul(red).mul(swell.mul(0.85).add(0.1)).mul(flow));
  }
  if (eyes) light = light.add(eyeLight(eyes));
  const grain = snoise(ownPosition.mul(0.8))
    .mul(0.05)
    .add(snoise(ownPosition.mul(2.9)).mul(0.02));
  if (foot && dye) {
    const line = dye.mul(1.35).sub(0.12).sub(ownPosition.y.sub(foot).div(TALL)).add(grain);
    const wet = smoothstep(0, 0.05, line);
    const lum = own.dot(vec3(0.3, 0.5, 0.2));
    paint = mix(own, vec3(0.42, 0.006, 0.014).mul(lum.mul(1.1).add(0.12)), wet);
    // the edge that climbs is darkest and shines
    const edge = smoothstep(0, 0.02, line).mul(smoothstep(0.09, 0.03, line));
    light = light.mul(wet.mul(0.7).oneMinus()).add(vec3(0.5, 0.012, 0.018).mul(edge));
  }
  m.colorNode = paint;
  m.emissiveNode = light;
  if (!gone) return m;
  const left = snoise(ownPosition.mul(0.6)).mul(0.3).add(grain.mul(3)).add(0.5).sub(gone.mul(1.2).sub(0.1));
  m.maskNode = left.greaterThan(0);
  m.emissiveNode = light.add(
    vec3(1.1, 0.04, 0.04)
      .mul(smoothstep(0.07, 0, left))
      .mul(smoothstep(0, 0.05, gone)),
  );
  return m;
}
/** The court with blood on its stairs. `ran` 0..1 how far down it has come. */
export class CourtSkin {
  readonly ran: BloodDial = uniform(0);
  /** World to court: x to its left, y up, z ahead, in metres. */
  private readonly inside = uniform(new T.Matrix4());
  private readonly lit: BloodDial = uniform(0.4);
  private readonly spare = new T.Matrix4();

  place(group: T.Object3D, glow: number): void {
    group.updateMatrixWorld();
    this.inside.value.copy(this.spare.copy(group.matrixWorld).invert());
    this.lit.value = glow;
  }
  make(src: T.MeshStandardMaterial): T.Material {
    const m = new T.MeshStandardNodeMaterial();
    const { map, normalMap, roughnessMap, metalnessMap } = src;
    Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.3 });
    if (!map) return m;
    const own = texture(map).rgb;
    const p = this.inside.mul(vec4(ownPosition, 1)).xyz;
    const torn = snoise(vec3(p.z.mul(0.5), p.x.mul(1.2), 3)).mul(0.7);
    const wide = p.z.sub(12).mul(0.11).add(1.9).add(torn);
    // on the stairs, not on the walls beside them
    const floor = float(28.5).sub(p.z).div(13.5).clamp(0, 1).mul(8.1);
    const low = smoothstep(1.7, 1.1, p.y.sub(floor).abs());
    const front = this.ran
      .mul(20)
      .add(11)
      .add(torn.mul(1.5))
      .add(snoise(vec3(p.x.mul(0.9), 1, 8)).mul(1.4));
    const on = smoothstep(0, 0.3, wide.sub(p.x.abs()))
      .mul(smoothstep(0, 0.4, front.sub(p.z)))
      .mul(smoothstep(9, 10, p.z))
      .mul(low);
    const run = fbm(vec3(p.x.mul(0.8), p.y.mul(0.4), p.z.mul(0.5).sub(GU.uTime.mul(1.1))));
    const blood = mix(vec3(0.12, 0.002, 0.005), vec3(0.4, 0.008, 0.014), run.mul(0.5).add(0.5));
    m.colorNode = mix(own, blood, on);
    const shine = smoothstep(0.35, 0.6, run).mul(0.12).mul(on);
    const glass = smoothstep(0.12, 0.4, own.r.sub(own.g)).mul(on.oneMinus());
    m.emissiveNode = vec3(1.4, 0.07, 0.07).mul(glass).mul(this.lit).add(shine);
    return m;
  }
}
