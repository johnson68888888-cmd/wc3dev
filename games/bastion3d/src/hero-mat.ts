// Hero materials (TSL): one program for every hero (pose picked by a per-material uniform, joints blended), shared
// surface look (surface-look.ts) with rain wetness (GU.uWet), runes and eyes (`heroGlowU`), windwalk rim (`stealthU`).
import { type CrowdAnim, crowdPosition, FIG_PIV, type HumanoidMaps, type PoseAngles } from '@wc3dev/figure';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import { bumpNormal, opaque, uRgb } from '@wc3dev/render';
import {
  abs,
  attribute,
  dot,
  If,
  mix,
  normalMap,
  normalView,
  positionGeometry,
  positionViewDirection,
  pow,
  sin,
  texture,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { WET_UNIT } from './data/weather.ts';
import { HCOL, HSKIN } from './hero-look.ts';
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

type Pose = (A: PoseAngles, anim: CrowdAnim) => void;

/** One hero's look: pose function and pivots, rune / eye glow colour, moonlit rim, optional stealth uniform. */
export interface HeroLook {
  pose: Pose;
  /** posing pivots of the hero's build (FigureRig.piv; default FIG_PIV) */
  piv?: readonly Vec3[];
  glowCol?: Rgb;
  rim?: Rgb;
  stealthU?: THREE.UniformNode<'float'>;
  /** PBR maps of an imported model (importFigure): replaces the procedural surface look, keeps pose and rim */
  tex?: HumanoidMaps;
}

/** Runs `poses[kind]`: every hero material holds every pose, so they compile to one program (main and shadow). */
function dispatch(poses: readonly Pose[], kind: F): Pose {
  return (A, anim) => {
    let chain = If(kind.lessThan(0.5), () => poses[0](A, anim));
    for (let i = 1; i < poses.length - 1; i++) chain = chain.ElseIf(kind.lessThan(i + 0.5), () => poses[i](A, anim));
    if (poses.length > 1) chain.Else(() => poses[poses.length - 1](A, anim));
  };
}

/** Crowd materials for heroes (守夜人, 铸铁守卫, 烈刃剑圣, 巫妖王, 食尸鬼 …), one per look, sharing one program. */
export function heroMats<K extends string>(looks: Record<K, HeroLook>): Record<K, THREE.MeshStandardNodeMaterial> {
  const keys = Object.keys(looks) as K[];
  const poses = keys.map((k) => looks[k].pose);
  return Object.fromEntries(keys.map((k, i) => [k, heroMat(dispatch(poses, uniform(i)), looks[k])])) as Record<
    K,
    THREE.MeshStandardNodeMaterial
  >;
}

function heroMat(pose: Pose, look: HeroLook): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  m.positionNode = crowdPosition(look.piv ?? FIG_PIV, pose, { blend: true });
  if (look.tex) {
    texturedLook(m, look.tex, look);
    return m;
  }
  const S = surfaces(HSKIN);
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  m.colorNode = opaque(tint.mul(surfShade(S)).mul(mix(1, WET_UNIT.dark, GU.uWet)));
  m.roughnessNode = surfRough(S, LOOK.rough).mul(mix(1, WET_UNIT.rough, GU.uWet));
  m.metalnessNode = S.metal.mul(LOOK.metal);
  const normal = bumpNormal(surfHeight(S), uniform(LOOK.bump));
  m.normalNode = normal;
  m.emissiveNode = emissive(S.glow, S.eye, S.metal, normal, look);
  return m;
}

/** An imported model's maps (base colour, normal, glTF roughness G / metalness B, emissive) with wetness and rim. */
function texturedLook(m: THREE.MeshStandardNodeMaterial, t: HumanoidMaps, look: HeroLook): void {
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  const base: THREE.Node<'vec3'> = t.map ? texture(t.map).rgb : vec3(0.6, 0.6, 0.62);
  m.colorNode = opaque(base.mul(tint).mul(mix(1, WET_UNIT.dark, GU.uWet)));
  const orm = t.ormMap ? texture(t.ormMap) : null;
  m.roughnessNode = (orm ? orm.g : uniform(0.7)).mul(mix(1, WET_UNIT.rough, GU.uWet));
  m.metalnessNode = orm ? orm.b : uniform(0);
  const normal = t.normalMap ? normalMap(texture(t.normalMap)) : normalView;
  if (t.normalMap) m.normalNode = normal;
  const fres = pow(abs(dot(normal, positionViewDirection)).oneMinus(), 3);
  const glow = t.emissiveMap
    ? texture(t.emissiveMap).rgb.mul(uRgb([t.emissive.r, t.emissive.g, t.emissive.b]))
    : vec3(0, 0, 0);
  // heroGlowU at its 0.35 rest keeps the map's own strength; skills brighten it
  m.emissiveNode = glow.mul(heroGlowU.mul(2.85)).add(uRgb(look.rim ?? LOOK.rim).mul(fres));
}

/** Ember / flame glow along runes & eyes, cool rim for silhouette clarity, and optional spectral windwalk shimmer. */
function emissive(glow: F, eye: F, metal: F, normal: THREE.Node<'vec3'>, look: HeroLook): THREE.Node<'vec3'> {
  const flick = sin(GU.uTime.mul(5).add(positionGeometry.y.mul(20)))
    .mul(0.15)
    .add(0.85);
  const fres = pow(abs(dot(normal, positionViewDirection)).oneMinus(), 3);
  const baseRim = uRgb(look.rim ?? LOOK.rim)
    .mul(fres)
    .mul(metal.add(1));
  const out = uRgb(look.glowCol ?? HCOL.ember)
    .mul(heroGlowU)
    .mul(glow.mul(flick).mul(1.6).add(eye.mul(0.75)))
    .add(baseRim);
  // every hero carries the stealth term (a 0 uniform when it has none) so the program stays shared
  const pulse = sin(GU.uTime.mul(9).sub(positionGeometry.y.mul(8)))
    .mul(0.2)
    .add(0.8);
  return out.add(
    uRgb(LOOK.phantomRim)
      .mul(fres.mul(1.15).add(0.08))
      .mul(pulse)
      .mul(look.stealthU ?? uniform(0)),
  );
}
