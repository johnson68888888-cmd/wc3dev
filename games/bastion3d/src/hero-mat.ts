// Hero material (TSL): posed by heroPose; per surface class (hero-look.ts) woven cloth with a muddy hem, scratched
// and worn plate, cracked leather, skin, and ember runes / eyes whose glow the cast view drives (`heroGlowU`).
import { crowdPosition, FIG_PIV } from '@wc3dev/figure';
import { bumpNormal, fbm, opaque, snoise, sstep, uRgb } from '@wc3dev/render';
import {
  abs,
  attribute,
  clamp,
  dot,
  float,
  mix,
  positionGeometry,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  step,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { HCOL, HSKIN } from './hero-look.ts';
import { heroPose } from './hero-pose.ts';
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

/** Surface class masks (0 / 1 per vertex) and the rest-pose noises shared by colour, roughness and bump. */
function surfaces() {
  const cls = attribute<'float'>('aSkin', 'float');
  const is = (k: number): F => step(k - 0.5, cls).mul(step(cls, k + 0.5));
  const metal = is(HSKIN.metal);
  const leather = is(HSKIN.leather);
  const glow = is(HSKIN.glow);
  const eye = is(HSKIN.eye);
  const skin = is(HSKIN.skin);
  const cloth = float(1).sub(metal).sub(leather).sub(glow).sub(eye).sub(skin);
  const P = positionGeometry;
  return {
    metal,
    leather,
    glow,
    eye,
    skin,
    cloth,
    wear: fbm(P.mul(7)),
    grain: snoise(P.mul(38)),
    scratch: smoothstep(0.025, 0, abs(snoise(P.mul(vec3(40, 4, 40)).add(1.3)))),
    crack: smoothstep(0.04, 0, abs(snoise(P.mul(24).add(5)))),
    weave: sin(P.x.add(P.z).mul(480))
      .mul(sin(P.y.mul(480)))
      .mul(0.5)
      .add(0.5),
    hem: sstep(0.55, 0.08, P.y),
  };
}
type Surf = ReturnType<typeof surfaces>;

function shadeOf(S: Surf): F {
  const cloth = S.weave
    .mul(0.07)
    .add(0.93)
    .mul(S.wear.mul(0.35).add(1))
    .mul(mix(1, 0.5, S.hem));
  const metal = S.grain
    .mul(0.06)
    .add(1)
    .mul(mix(1, 0.62, sstep(0.05, -0.45, S.wear)))
    .add(S.scratch.mul(0.12));
  const leather = S.wear.mul(0.3).add(1).mul(S.crack.mul(0.45).oneMinus());
  return cloth
    .mul(S.cloth)
    .add(metal.mul(S.metal))
    .add(leather.mul(S.leather))
    .add(S.grain.mul(0.05).add(1).mul(S.skin))
    .add(S.glow.add(S.eye));
}

function roughOf(S: Surf): F {
  const R = LOOK.rough;
  return clamp(
    S.cloth
      .mul(R.cloth)
      .add(S.metal.mul(S.scratch.mul(0.25).add(S.wear.mul(0.12)).add(R.metal)))
      .add(S.leather.mul(S.grain.mul(0.1).add(R.leather)))
      .add(S.skin.mul(R.skin))
      .add(S.glow.add(S.eye).mul(0.5)),
    0.08,
    1,
  );
}

/** The hero's crowd material: one instance, its own program (pose, classes and glow differ from the soldiers'). */
export function heroMat(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  m.positionNode = crowdPosition(FIG_PIV, heroPose);
  const S = surfaces();
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  m.colorNode = opaque(tint.mul(shadeOf(S)));
  m.roughnessNode = roughOf(S);
  m.metalnessNode = S.metal.mul(LOOK.metal);
  const height = S.weave
    .mul(0.15)
    .add(S.wear.mul(0.4))
    .mul(S.cloth)
    .add(S.scratch.mul(-0.5).add(S.grain.mul(0.15)).mul(S.metal))
    .add(S.wear.mul(0.6).sub(S.crack).mul(S.leather));
  const normal = bumpNormal(height, uniform(LOOK.bump));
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
