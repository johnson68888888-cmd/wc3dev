// Procedural surface material (TSL): layered noise colour, crevices, veins / cracks / rust, bump and rage glow.
import { abs, clamp, float, mix, positionGeometry, positionWorld, sin, smoothstep, uniform, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { bumpNormal } from './bump.ts';
import { opaque, sstep, uRgb } from './math.ts';
import { fbm, snoise } from './noise.ts';

type F = THREE.Node<'float'>;
type Rgb = readonly [number, number, number];

/** Shared shader inputs: seconds for the glow pulse, 0..1+ rage scaling the glow. */
export interface SurfUniforms {
  uTime: THREE.Node<'float'>;
  uRage: THREE.Node<'float'>;
}

/** Extra layer on top of the base noise colour. */
export type SurfKind = 'plain' | 'veins' | 'cracks' | 'metal' | 'glowall';
export interface SurfOpts {
  /** base colours: a / b mixed by noise, c accent, d crevice */
  a: Rgb;
  b: Rgb;
  c: Rgb;
  d: Rgb;
  kind?: SurfKind;
  ns?: number;
  bump?: number;
  rough?: number;
  metal?: number;
  cc?: number;
  ccr?: number;
  sheen?: number;
  sheenColor?: number;
  vein?: Rgb;
  glow?: Rgb;
  glowBase?: number;
  glowGain?: number;
  cmix?: number;
  dmix?: number;
  side?: THREE.Side;
  /** noise in world space (instanced pieces differ) instead of object space */
  world?: boolean;
  /** far view: two noise octaves, no bump (every noise call costs per pixel) */
  lite?: boolean;
}

// the per-material numbers are uniforms, not constants, so materials of one kind share a shader program
const v3 = uRgb;
const v1 = (x: number): F => uniform(x);

/** Three noise octaves at `P` (broad, medium, fine), crevices where the medium one dips, and a bump height. */
export function surfNoise(P: THREE.Node<'vec3'>, lite = false): { n1: F; n2: F; n3: F; crev: F; h: F } {
  const n1 = fbm(P);
  const n2 = lite ? snoise(P.mul(3.1).add(7.3)) : fbm(P.mul(3.1).add(7.3));
  const n3: F = lite ? float(0) : snoise(P.mul(9).add(3.1));
  const crev = sstep(0.05, -0.45, n2);
  return { n1, n2, n3, crev, h: n1.mul(0.55).add(n2.mul(0.35)).add(n3.mul(0.1)) };
}

/** Noise layers shared by colour, roughness, normal and glow. */
function layers(o: SurfOpts) {
  const pos = o.world ? positionWorld : positionGeometry;
  const P = pos.mul(v1(o.ns ?? 2));
  const { n1, n2, n3, crev, h: h0 } = surfNoise(P, o.lite);
  let col = mix(v3(o.a), v3(o.b), smoothstep(-0.35, 0.45, n1));
  col = mix(col, v3(o.c), smoothstep(0.25, 0.75, n2).mul(v1(o.cmix ?? 0.6)));
  col = mix(col.mul(n3.mul(0.2).add(0.9)), v3(o.d), crev.mul(v1(o.dmix ?? 0.7)));
  let h: F = h0;
  let vein: F = float(0);
  let rust: F = float(0);
  if (o.kind === 'veins') {
    const vn = abs(snoise(P.mul(1.4).add(vec3(3, 1, 7))).add(snoise(P.mul(2.9).add(2)).mul(0.5)));
    vein = smoothstep(0, 0.05, vn)
      .oneMinus()
      .mul(smoothstep(0.05, 0.5, snoise(P.mul(0.55).add(2))));
    col = mix(col, v3(o.vein ?? [0.1, 0.15, 0.08]), vein.mul(0.85));
    h = h.add(vein.mul(0.3));
  } else if (o.kind === 'cracks') {
    const crack = smoothstep(0, 0.04, abs(snoise(P.mul(2.3).add(1.3)))).oneMinus();
    col = mix(col, v3(o.d), crack.mul(0.85));
    h = h.sub(crack.mul(0.35));
  } else if (o.kind === 'metal') {
    rust = smoothstep(-0.1, 0.35, n1.add(n2.mul(0.3)));
    col = mix(col, v3(o.c), rust);
  }
  return { pos, col, h, crev, vein, rust };
}

/** The material's constant parameters (the noise layers drive the nodes on top). */
function physical(o: SurfOpts): THREE.MeshPhysicalNodeMaterial {
  return new THREE.MeshPhysicalNodeMaterial({
    roughness: o.rough ?? 0.6,
    metalness: o.metal ?? 0,
    clearcoat: o.cc ?? 0,
    clearcoatRoughness: o.ccr ?? 0.4,
    sheen: o.sheen ?? 0,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(o.sheenColor ?? 0x445533),
    side: o.side ?? THREE.FrontSide,
  });
}

/** Glow of 'veins' (pulsing along the veins) and 'glowall' (crevices brightest), scaled by rage. */
function glow(o: SurfOpts, L: ReturnType<typeof layers>, U: SurfUniforms): THREE.Node<'vec3'> {
  const pulse = sin(U.uTime.mul(2.6).add(L.pos.y.mul(3)))
    .mul(0.35)
    .add(0.65);
  const gl = U.uRage.mul(v1(o.glowGain ?? 0)).add(v1(o.glowBase ?? 0));
  const amount = o.kind === 'veins' ? L.vein.mul(pulse) : L.crev.mul(0.6).add(0.4);
  return v3(o.glow ?? [0, 0, 0])
    .mul(amount)
    .mul(gl);
}

/** Physical material whose colour, roughness, normal and glow come from 3D noise (no textures, no UVs). */
export function surfMat(o: SurfOpts, U: SurfUniforms): THREE.MeshPhysicalNodeMaterial {
  const m = physical(o);
  const L = layers(o);
  m.colorNode = opaque(L.col);
  let rough = clamp(
    v1(o.rough ?? 0.6)
      .add(L.crev.mul(0.15))
      .sub(L.vein.mul(0.35)),
    0.04,
    1,
  );
  if (o.kind === 'metal') {
    rough = mix(rough, 0.85, L.rust);
    m.metalnessNode = mix(v1(o.metal ?? 0), 0.1, L.rust);
  }
  m.roughnessNode = rough;
  if (!o.lite) m.normalNode = bumpNormal(L.h, v1(o.bump ?? 0.01));
  if (o.kind === 'veins' || o.kind === 'glowall') m.emissiveNode = glow(o, L, U);
  return m;
}
