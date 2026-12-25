// Tileable ground of the five neutral domains, from Tripo images: cracked cinder with embers, leaf mould over roots, a
// drowned seabed, worn marble flags, star-inlaid slate. The relief is read from how light each spot is. What is far
// brighter in one colour than in the others glows (world/ground.ts).
import type { Pattern } from '@wc3dev/render';
import { dot, float, max, mix, smoothstep, texture, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import astralUrl from '../assets/ground/astral.webp?url';
import cinderUrl from '../assets/ground/cinder.webp?url';
import marbleUrl from '../assets/ground/marble.webp?url';
import mouldUrl from '../assets/ground/mould.webp?url';
import seabedUrl from '../assets/ground/seabed.webp?url';
import { BUILDING_ASSETS } from '../data/building-study.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;

const loads: Promise<void>[] = [];
function image(url: string): THREE.Texture {
  const t = new THREE.Texture();
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  const load = async (): Promise<void> => {
    t.image = (await new THREE.TextureLoader().loadAsync(url)).image;
    t.needsUpdate = true;
  };
  if (BUILDING_ASSETS) loads.push(load());
  return t;
}

/** `light`: how much of the image's brightness is kept; `lie`: the lightness (linear) of its joints and of its tops. */
interface Look {
  readonly light: number;
  readonly lie: readonly [number, number];
  readonly rough: number;
  /** What glows: its share here, from the image's colour, and its colour. */
  readonly lit?: (c: V3) => F;
  readonly glow?: readonly [number, number, number];
}
function pictured(url: string, look: Look): Pattern {
  const t = image(url);
  return (uv) => {
    const c = texture(t, uv).rgb.toVar();
    const lit = look.lit ? look.lit(c).toVar() : float(0);
    // the lie of the stones from a blurred copy, the grain on top of it
    const high = (level: number): F =>
      smoothstep(look.lie[0], look.lie[1], dot(texture(t, uv).level(float(level)).rgb, vec3(0.3, 0.6, 0.1)));
    const h = mix(high(3), high(1), 0.4).mul(lit.oneMinus());
    const alb = mix(c.mul(look.light), vec3(...(look.glow ?? [0, 0, 0])).mul(max(c.r, c.b).mul(0.5).add(0.6)), lit);
    return { alb, h: h.mul(0.7).add(0.15), r: float(look.rough) };
  };
}

export const SOIL_PATTERNS = {
  cinder: pictured(cinderUrl, {
    light: 1.3,
    lie: [0, 0.09],
    rough: 0.85,
    lit: (c) => smoothstep(0.1, 0.3, c.r.sub(c.b)),
    glow: [1, 0.24, 0.02],
  }),
  mould: pictured(mouldUrl, { light: 1.35, lie: [0, 0.14], rough: 0.92 }),
  seabed: pictured(seabedUrl, { light: 0.8, lie: [0.05, 0.34], rough: 0.6 }),
  marble: pictured(marbleUrl, { light: 0.5, lie: [0.03, 0.42], rough: 0.68 }),
  astral: pictured(astralUrl, {
    light: 1.15,
    lie: [0.005, 0.07],
    rough: 0.62,
    lit: (c) => smoothstep(0.025, 0.07, c.b.sub(c.g)),
    glow: [0.3, 0.2, 0.86],
  }),
} as const;
/** Settles once the images are loaded: they are drawn into the ground's layers after that. */
export const soilReady: Promise<unknown> = Promise.all(loads);
