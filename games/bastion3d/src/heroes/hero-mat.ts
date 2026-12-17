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
  materialEmissive,
  metalness,
  mix,
  normalGeometry,
  normalView,
  normalViewGeometry,
  positionGeometry,
  positionViewDirection,
  positionWorld,
  pow,
  sin,
  uniform,
  vec3,
  vec4,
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

/** Surface numbers: roughness per class, metalness of plate, bump strength, moonlit rim. */
const LOOK = {
  // plate at 0.4: smoother plate blew the moon's highlight out to white on helmets and pauldrons
  rough: { cloth: 0.92, metal: 0.4, leather: 0.56, skin: 0.58 },
  metal: 0.68,
  bump: 0.003,
  rim: [0.055, 0.07, 0.115] as Rgb,
} as const;

type Pose = (A: PoseAngles, anim: CrowdAnim) => void;

/** One armoured crowd look: pose function and pivots, rune / eye glow colour, moonlit rim. */
export interface HeroLook {
  pose: Pose;
  /** posing pivots of the hero's build (FigureRig.piv; default FIG_PIV) */
  piv?: readonly Vec3[];
  glowCol?: Rgb;
  rim?: Rgb;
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

/** Ember / flame glow along runes & eyes and cool rim for silhouette clarity. */
function emissive(glow: F, eye: F, metal: F, look: HeroLook): THREE.Node<'vec3'> {
  const flick = sin(GU.uTime.mul(5).add(positionGeometry.y.mul(20)))
    .mul(0.15)
    .add(0.85);
  // rim from the smooth normal: on the bumped one it speckled pixel by pixel
  const fres = pow(abs(dot(normalViewGeometry, positionViewDirection)).oneMinus(), 3);
  const baseRim = uRgb(look.rim ?? LOOK.rim)
    .mul(fres)
    .mul(metal.add(1));
  return uRgb(look.glowCol ?? HCOL.ember)
    .mul(heroGlowU)
    .mul(glow.mul(flick).mul(1.6).add(eye.mul(0.75)))
    .add(baseRim);
}

// The knight's cape lies on the negative Z side of the quantized bind pose. Fire climbs with the folds.
function frozenHem(): F {
  const pos = positionGeometry;
  const y = pos.y.add(0.72);
  const wave = sin(pos.x.mul(19).add(y.mul(8)).sub(GU.uTime.mul(3.4)));
  const ice = sin(pos.x.mul(42).sub(y.mul(5.7)).add(GU.uTime.mul(2.83)).add(wave.mul(1.82)));
  const fabric = pos.z.negate().smoothstep(0.105, 0.187).mul(pos.x.add(0.09).abs().smoothstep(0.38, 0.54).oneMinus());
  const burn = y.add(wave.mul(0.13)).add(ice.mul(0.084)).sub(pos.x.add(0.09).abs().mul(0.83));
  const frost = burn.smoothstep(0, 0.62).oneMinus();
  return fabric.mul(frost).mul(ice.mul(0.31).add(0.47)).mul(frost);
}

// The skinned meshes use their original PBR maps. Add only the light from the forge, keeping one pass.
export function forgeSurface(
  mesh: THREE.Mesh,
  color: THREE.Color,
  weapon: boolean,
): { m: THREE.MeshStandardMaterial; light: THREE.Vector4; visor: THREE.Matrix4 } {
  const original = mesh.material as THREE.MeshStandardMaterial;
  const m = new THREE.MeshStandardNodeMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(m, original);
  const light = uniform(new THREE.Vector4(0, 0, 0, 0));
  const visor = uniform(new THREE.Matrix4());
  const rim = pow(dot(normalView, positionViewDirection).abs().oneMinus(), 2);
  const p = visor.mul(vec4(positionWorld, 1)).xyz;
  const d = vec3(p.x.abs().sub(0.038), p.y.mul(2.85), p.z.mul(0.92)).length();
  const eyes = d.smoothstep(0.008, 0.036).oneMinus();
  const shimmer = sin(positionGeometry.y.mul(12).sub(GU.uTime.mul(5)))
    .mul(0.5)
    .add(0.5)
    .pow(5);
  const edge = light.x.mul(rim.mul(0.68).add(0.052)).mul(shimmer.mul(light.z).add(1));
  // A travelling glint catches the knight's metal bevels and etched runes above the glowing hem.
  const pass = sin(positionGeometry.y.mul(5.1).add(positionGeometry.x.mul(1.3)).sub(GU.uTime.mul(2.75))).smoothstep(
    0.72,
    1,
  );
  const ice = metalness
    .mul(rim.mul(0.62).add(0.029))
    .add(materialEmissive.b.mul(0.4))
    .mul(pass.mul(0.85).add(0.33))
    .add(frozenHem())
    .mul(light.w);
  const armor = rim
    .mul(light.y)
    .add(ice)
    .mul(positionWorld.y.sub(light.x).smoothstep(-0.23, -0.1).oneMinus())
    .add(eyes.mul(light.z));
  m.emissiveNode = materialEmissive.add(uniform(color).mul(weapon ? edge : armor));
  mesh.material = m;
  return { m: m as unknown as THREE.MeshStandardMaterial, light: light.value, visor: visor.value };
}
