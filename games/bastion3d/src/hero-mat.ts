// Hero material (TSL): posed per hero, the shared surface look (surface-look.ts) per hero class (hero-look.ts), and
// ember runes / eyes whose glow the cast view drives (`heroGlowU`).
import { type CrowdAnim, crowdPosition, FIG_PIV, type PoseAngles } from '@wc3dev/figure';
import { bumpNormal, opaque, uRgb } from '@wc3dev/render';
import { abs, attribute, dot, positionGeometry, positionViewDirection, pow, sin, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { HCOL, HSKIN } from './hero-look.ts';
import { heroPose } from './hero-pose.ts';
import { surfaces, surfHeight, surfRough, surfShade } from './surface-look.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;

/** Glow of the runes, lantern, bolt head and eyes (hero-view.ts eases it; unit-view.ts copies it per frame). */
export const heroGlowU = uniform(0.35);

/** Surface numbers: roughness per class, metalness of plate, bump strength, moonlit rim. */
const LOOK = {
  rough: { cloth: 0.92, metal: 0.3, leather: 0.58, skin: 0.6 },
  metal: 0.65,
  bump: 0.003,
  rim: [0.05, 0.065, 0.11],
} as const;

/** A hero's crowd material, posed by `pose` (守夜人 heroPose, 铸铁守卫 guardPose): one instance, its own program
 *  (pose, classes and glow differ from the soldiers'). */
export function heroMat(pose: (A: PoseAngles, anim: CrowdAnim) => void = heroPose): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  m.positionNode = crowdPosition(FIG_PIV, pose);
  const S = surfaces(HSKIN);
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  m.colorNode = opaque(tint.mul(surfShade(S)));
  m.roughnessNode = surfRough(S, LOOK.rough);
  m.metalnessNode = S.metal.mul(LOOK.metal);
  const normal = bumpNormal(surfHeight(S), uniform(LOOK.bump));
  m.normalNode = normal;
  m.emissiveNode = emissive(S.glow, S.eye, S.metal, normal);
  return m;
}

/** Ember glow (flickering along the body) of runes and eyes, plus a cool rim that keeps the silhouette readable. */
function emissive(glow: F, eye: F, metal: F, normal: THREE.Node<'vec3'>): THREE.Node<'vec3'> {
  const flick = sin(GU.uTime.mul(5).add(positionGeometry.y.mul(20)))
    .mul(0.15)
    .add(0.85);
  const fres = pow(abs(dot(normal, positionViewDirection)).oneMinus(), 3);
  return uRgb(HCOL.ember)
    .mul(heroGlowU)
    .mul(glow.mul(flick).mul(1.6).add(eye.mul(0.7)))
    .add(uRgb(LOOK.rim).mul(fres).mul(metal.add(1)));
}
