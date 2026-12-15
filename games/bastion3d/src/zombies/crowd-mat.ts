// Zombie crowd material (TSL): GPU gaits (zombie-pose.ts) and skin / vein / glow / metal / leather PBR shading.

import { crowdPosition } from '@wc3dev/figure';
import type { Vec3 } from '@wc3dev/procgeo';
import { bumpNormal, fbm, opaque, snoise, sstep, uRgb } from '@wc3dev/render';
import {
  abs,
  attribute,
  clamp,
  dot,
  float,
  mix,
  normalView,
  positionGeometry,
  positionViewDirection,
  pow,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { WET_UNIT } from '../data/weather.ts';
import { GU } from '../render/uniforms.ts';
import { zombiePose } from './zombie-pose.ts';

type F = THREE.Node<'float'>;
type Rgb = readonly [number, number, number];
type CrowdKind = 'zombie' | 'runner';

export interface CrowdMatOpts {
  kind: CrowdKind;
  atlas?: THREE.Texture;
  /** pivots: waist, neck, shoulder L/R, hip L/R, elbow L/R, knee L/R, right hand grip */
  piv: readonly Vec3[];
  /** attack cycle (s) */
  atk: number;
  /** noise scale, bump strength, colour variation */
  ns: number;
  bump: number;
  vary?: number;
  rough?: number;
  veins?: boolean;
  glow?: Rgb;
  rim?: Rgb;
  eye?: Rgb;
  /** emissive hit flash colour, scaled by the instance's aBlend.x (0..1); zombies only (soldiers use aBlend) */
  flash?: Rgb;
  /** distant LODs: flat colour, no noise / veins / bump (per-pixel noise is the crowd main late-siege cost) */
  flat?: boolean;
  /** farthest LOD: no lighting, the instance tint × `GU.uFarLight` (every light costs per pixel) */
  unlit?: boolean;
}

function surfaceInputs(atlas?: THREE.Texture) {
  const dye = attribute<'vec4'>('aTint', 'vec4').rgb;
  const skin = atlas ? float(0) : attribute<'float'>('aSkin', 'float');
  return { skin, tint: atlas ? dye.mul(texture(atlas).rgb) : dye };
}

/** Surface shading nodes driven by `aSkin`: 0 cloth, 1 skin (+ veins), 2 emissive glow, 3 PBR metal, 4 leather/wood. */
function applyShading(m: THREE.MeshStandardNodeMaterial, o: CrowdMatOpts): void {
  const vary = uniform(o.vary ?? 1);
  const { skin, tint } = surfaceInputs(o.atlas);
  const isSkin = step(0.5, skin).mul(step(skin, 1.5));
  const isGlow = step(1.5, skin).mul(step(skin, 2.5));
  const isMetal = step(2.5, skin).mul(step(skin, 3.5));
  const isLeather = step(3.5, skin);
  const P = positionGeometry.mul(uniform(o.ns));
  const n1: F = o.flat ? float(0) : fbm(P);
  const n3: F = o.flat ? float(0) : snoise(P.mul(6).add(2));
  const crev: F = o.flat ? float(0) : sstep(0.05, -0.5, n1);
  const shade = o.flat
    ? float(0.88)
    : float(1)
        .add(n1.mul(0.3).add(n3.mul(0.1)).sub(0.18).mul(vary))
        .mul(mix(1, 0.35, crev.mul(vary.mul(0.5))));
  let vein: F = float(0);
  if (o.veins !== false && !o.flat) {
    const vn = abs(snoise(P.mul(1.7).add(3)));
    vein = smoothstep(0, 0.07, vn)
      .oneMinus()
      .mul(isSkin)
      .mul(smoothstep(0, 0.5, snoise(P.mul(0.6).add(2))));
  }
  // subtle brushed metallic sheen so steel & brass gleam crisply under night lighting without hotspot glare
  const surfShade = mix(shade, mix(float(1), shade, 0.5), isMetal);
  m.colorNode = o.unlit
    ? opaque(tint.mul(GU.uFarLight))
    : opaque(
        tint.mul(mix(vec3(surfShade), vec3(0.45, 0.75, 0.4).mul(shade), vein)).mul(mix(1, WET_UNIT.dark, GU.uWet)),
      );
  m.metalnessNode = isMetal.mul(0.66).add(isLeather.mul(0.08));
  const baseRough = mix(mix(uniform(o.rough ?? 0.8), float(0.62), isSkin), float(0.46), isLeather);
  const rough = mix(baseRough, float(0.38), isMetal);
  const wetRough = mix(1, WET_UNIT.rough, GU.uWet);
  m.roughnessNode = clamp(rough.add(crev.mul(0.16)).sub(vein.mul(0.3)).mul(wetRough), 0.12, 1);
  const normal = o.flat
    ? normalView
    : bumpNormal(n1.mul(0.6).add(n3.mul(0.25)), uniform(o.bump).mul(mix(float(1), float(0.35), isMetal)));
  if (!o.flat) m.normalNode = normal;
  const pulse = sin(GU.uTime.mul(2).add(positionGeometry.y.mul(5)))
    .mul(0.5)
    .add(0.5);
  const fres = pow(abs(dot(normal, positionViewDirection)).oneMinus(), 3);
  const rimBoost = float(1).add(isMetal.mul(0.55));
  m.emissiveNode = uRgb(o.glow ?? [0.3, 0.9, 0.2])
    .mul(vein.mul(pulse))
    .add(uRgb(o.eye ?? [4, 1.2, 0.2]).mul(isGlow))
    .add(uRgb(o.rim ?? [0, 0, 0]).mul(fres.mul(rimBoost)))
    .add(o.flash ? uRgb(o.flash).mul(attribute<'vec4'>('aBlend', 'vec4').x).mul(fres.mul(2).add(0.5)) : vec3(0));
}

/** Standard material posed and shaded on the GPU; one per figure kind (pivots, gait and attack timing are uniforms). */
export function crowdMat(o: CrowdMatOpts): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: !o.atlas, roughness: o.rough ?? 0.78, metalness: 0 });
  const atk = uniform(o.atk);
  const runner = uniform(o.kind === 'runner' ? 1 : 0);
  if (o.unlit) m.lights = false;
  m.positionNode = crowdPosition(
    o.piv,
    (A, anim) => {
      zombiePose(A, anim, runner, atk);
    },
    { blend: !!o.atlas },
  );
  applyShading(m, o);
  return m;
}
