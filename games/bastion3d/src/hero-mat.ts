// Hero material (TSL): posed per hero, shared surface look (surface-look.ts) with rain wetness (GU.uWet), ember /
// flame runes and eyes (`heroGlowU`), plus optional spectral windwalk phantom rim (`stealthU`).
import { type CrowdAnim, crowdPosition, FIG_PIV, type PoseAngles } from '@wc3dev/figure';
import type { Rgb } from '@wc3dev/procgeo';
import { bumpNormal, opaque, uRgb } from '@wc3dev/render';
import { abs, attribute, dot, mix, positionGeometry, positionViewDirection, pow, sin, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { WET_UNIT } from './data/weather.ts';
import { HCOL, HSKIN } from './hero-look.ts';
import { heroPose } from './hero-pose.ts';
import { surfaces, surfHeight, surfRough, surfShade } from './surface-look.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;

/** Glow of the runes, lantern, bolt head and eyes (hero-view.ts eases it; unit-view.ts copies it per frame). */
export const heroGlowU = uniform(0.35);

/** Blademaster windwalk stealth shimmer (0 normal, 1 spectral phantom tint; driven by unit-view.ts). */
export const bladeWindU = uniform(0);

/** Surface numbers: roughness per class, metalness of plate, bump strength, moonlit rim & windwalk spectral rim. */
const LOOK = {
  rough: { cloth: 0.92, metal: 0.28, leather: 0.56, skin: 0.58 },
  metal: 0.68,
  bump: 0.003,
  rim: [0.055, 0.07, 0.115] as Rgb,
  phantomRim: [0.16, 0.55, 0.95] as Rgb,
} as const;

export interface HeroMatOpts {
  glowCol?: Rgb;
  rim?: Rgb;
  stealthU?: THREE.UniformNode<'float'>;
}

/** A hero's crowd material, posed by `pose` (守夜人 heroPose, 铸铁守卫 guardPose, 烈刃剑圣 bladePose). */
export function heroMat(
  pose: (A: PoseAngles, anim: CrowdAnim) => void = heroPose,
  opts: HeroMatOpts = {},
): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  m.positionNode = crowdPosition(FIG_PIV, pose, { blend: true });
  const S = surfaces(HSKIN);
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  m.colorNode = opaque(tint.mul(surfShade(S)).mul(mix(1, WET_UNIT.dark, GU.uWet)));
  m.roughnessNode = surfRough(S, LOOK.rough).mul(mix(1, WET_UNIT.rough, GU.uWet));
  m.metalnessNode = S.metal.mul(LOOK.metal);
  const normal = bumpNormal(surfHeight(S), uniform(LOOK.bump));
  m.normalNode = normal;
  m.emissiveNode = emissive(S.glow, S.eye, S.metal, normal, opts);
  return m;
}

/** Ember / flame glow along runes & eyes, cool rim for silhouette clarity, and optional spectral windwalk shimmer. */
function emissive(glow: F, eye: F, metal: F, normal: THREE.Node<'vec3'>, opts: HeroMatOpts): THREE.Node<'vec3'> {
  const flick = sin(GU.uTime.mul(5).add(positionGeometry.y.mul(20)))
    .mul(0.15)
    .add(0.85);
  const fres = pow(abs(dot(normal, positionViewDirection)).oneMinus(), 3);
  const baseRim = uRgb(opts.rim ?? LOOK.rim)
    .mul(fres)
    .mul(metal.add(1));
  let out = uRgb(opts.glowCol ?? HCOL.ember)
    .mul(heroGlowU)
    .mul(glow.mul(flick).mul(1.6).add(eye.mul(0.75)))
    .add(baseRim);
  if (opts.stealthU) {
    const pulse = sin(GU.uTime.mul(9).sub(positionGeometry.y.mul(8)))
      .mul(0.2)
      .add(0.8);
    out = out.add(uRgb(LOOK.phantomRim).mul(fres.mul(1.15).add(0.08)).mul(pulse).mul(opts.stealthU));
  }
  return out;
}
