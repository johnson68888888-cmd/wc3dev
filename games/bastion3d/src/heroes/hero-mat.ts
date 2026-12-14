// Hero materials (TSL): one program for every hero (pose picked by a per-material uniform, joints blended), shared
// surface look (surface-look.ts) with rain wetness (GU.uWet), runes and eyes (`heroGlowU`), windwalk rim (`stealthU`).
import { type CrowdAnim, crowdPosition, FIG_PIV, type PoseAngles } from '@wc3dev/figure';
import type { Rgb, Vec3 } from '@wc3dev/procgeo';
import { bumpNormal, imageTexture, normalVariance, opaque, triplanar, uRgb } from '@wc3dev/render';
import {
  abs,
  attribute,
  dot,
  If,
  mix,
  normalGeometry,
  normalViewGeometry,
  positionGeometry,
  positionViewDirection,
  pow,
  sin,
  uniform,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { WET_UNIT } from '../data/weather.ts';
import { type Surf, surfaces, surfHeight, surfRough, surfShade } from '../render/surface-look.ts';
import { GU } from '../render/uniforms.ts';
import { HCOL, HSKIN } from './hero-look.ts';

type F = THREE.Node<'float'>;

/** Packed detail map (R steel, G cloth, B leather, A rune glyphs) from the art set; engine.ts fills it at boot. */
export const ARMOR_DETAIL = imageTexture();
/** Triplanar tiles per metre of the surface detail and of the rune glyphs (glow class only); how strongly the
 *  detail shades the colour and varies the roughness. The image stays out of the bump: its derivatives flicker from
 *  pixel to pixel up close and its smooth spots sparkled white under the moon. */
const DETAIL = { scale: 3.2, runeScale: 4, shade: 0.9, rough: 0.1 } as const;

/** Glow of the runes, lantern, bolt head and eyes (hero-view.ts eases it; unit-view.ts copies it per frame). */
export const heroGlowU = uniform(0.35);

/** Blademaster windwalk stealth shimmer (0 normal, 1 spectral phantom tint; driven by unit-view.ts). */
export const bladeWindU = uniform(0);

/** Surface numbers: roughness per class, metalness of plate, bump strength, moonlit rim & windwalk spectral rim. */
const LOOK = {
  // plate at 0.4: smoother plate blew the moon's highlight out to white on helmets and pauldrons
  rough: { cloth: 0.92, metal: 0.4, leather: 0.56, skin: 0.58 },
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
  /** 1: the glow class shows rune glyphs from ARMOR_DETAIL (alpha) instead of a flat glow */
  runes?: number;
}

/** Runs `poses[kind]`: every hero material holds every pose, so they compile to one program (main and shadow). */
function dispatch(poses: readonly Pose[], kind: F): Pose {
  return (A, anim) => {
    let chain = If(kind.lessThan(0.5), () => poses[0](A, anim));
    for (let i = 1; i < poses.length - 1; i++) chain = chain.ElseIf(kind.lessThan(i + 0.5), () => poses[i](A, anim));
    if (poses.length > 1) chain.Else(() => poses[poses.length - 1](A, anim));
  };
}

/** Crowd materials for heroes (守夜人, 铸铁守卫, 烈刃剑圣, 霜誓骑士, 食尸鬼 …), one per look, sharing one program. */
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
  const S = surfaces(HSKIN);
  const D = detailOf(S);
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  m.colorNode = opaque(
    tint
      .mul(surfShade(S))
      .mul(D.mul(DETAIL.shade).add(1))
      .mul(mix(1, WET_UNIT.dark, GU.uWet)),
  );
  const normal = bumpNormal(surfHeight(S), uniform(LOOK.bump));
  m.normalNode = normal;
  m.roughnessNode = surfRough(S, LOOK.rough)
    .add(D.mul(DETAIL.rough))
    .mul(mix(1, WET_UNIT.rough, GU.uWet))
    .add(normalVariance(normal));
  m.metalnessNode = S.metal.mul(LOOK.metal);
  const rune = triplanar(ARMOR_DETAIL, positionGeometry, normalGeometry, DETAIL.runeScale).a;
  m.emissiveNode = emissive(
    S.glow.mul(mix(1, rune.mul(1.8).add(0.12), uniform(look.runes ?? 0))),
    S.eye,
    S.metal,
    look,
  );
  return m;
}

/** Signed image detail (about ±0.5) of the class under the pixel: steel on plate, weave on cloth, grain on leather. */
function detailOf(S: Surf): F {
  const d = triplanar(ARMOR_DETAIL, positionGeometry, normalGeometry, DETAIL.scale);
  return d.r
    .mul(S.metal)
    .add(d.g.mul(S.cloth))
    .add(d.b.mul(S.leather))
    .sub(S.metal.add(S.cloth).add(S.leather).mul(0.5));
}

/** Ember / flame glow along runes & eyes, cool rim for silhouette clarity, and optional spectral windwalk shimmer. */
function emissive(glow: F, eye: F, metal: F, look: HeroLook): THREE.Node<'vec3'> {
  const flick = sin(GU.uTime.mul(5).add(positionGeometry.y.mul(20)))
    .mul(0.15)
    .add(0.85);
  // rim from the smooth normal: on the bumped one it speckled pixel by pixel
  const fres = pow(abs(dot(normalViewGeometry, positionViewDirection)).oneMinus(), 3);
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
