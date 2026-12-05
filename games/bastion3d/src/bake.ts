// GPU texture baking: renders TSL patterns into tiling albedo / normal maps once at load (no image files).
import { clamp, int, normalize, sqrt, texture, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ALPHA_PATTERNS } from './bake-alpha.ts';
import { BUILD_PATTERNS } from './bake-build.ts';
import { GROUND_PATTERNS } from './bake-ground.ts';
import type { Pattern } from './bake-lib.ts';
import { renderer } from './render.ts';

const quad = new THREE.QuadMesh(new THREE.MeshBasicNodeMaterial());

/** A tiling bake target; `layers` > 1: an array texture (sample with `.depth(layer)`). */
export function bakeTarget(size: number, mips = true, layers = 1): THREE.RenderTarget {
  const t = new THREE.RenderTarget(size, size, {
    depth: layers,
    type: THREE.UnsignedByteType,
    depthBuffer: false,
    generateMipmaps: mips,
    minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
  });
  t.texture.anisotropy = Math.min(8, renderer.getMaxAnisotropy());
  return t;
}

/** Renders `out` (a fragment colour node of uv()) into every texel of `target` (array layer `layer`). */
export function bakePass(target: THREE.RenderTarget, out: THREE.Node<'vec4'>, layer = 0): void {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false, depthTest: false, depthWrite: false });
  m.fragmentNode = out;
  quad.material = m;
  renderer.setRenderTarget(target, layer);
  quad.render(renderer);
  renderer.setRenderTarget(null);
  m.dispose();
}

/** alb: rgb = sqrt(albedo), a = height (or alpha); nrm: rgb = tangent-space normal, a = roughness. */
export interface Baked {
  alb: THREE.Texture;
  nrm: THREE.Texture;
}

/** Bakes `pat` into layer `layer` of A (albedo + height) and N (normal + roughness); null: plain 2D targets. */
function bakeInto(
  A: THREE.RenderTarget,
  N: THREE.RenderTarget,
  pat: Pattern,
  nstr: number,
  layer: number | null,
): void {
  const p = pat(uv());
  const i = layer ?? 0;
  bakePass(A, vec4(sqrt(clamp(p.alb, 0, 1)), clamp(p.h, 0, 1)), i);
  const tx = 1 / A.width;
  const k = (nstr * A.width) / 256;
  const h = (dx: number, dy: number) => {
    const t = texture(A.texture, uv().add(vec2(dx, dy)));
    return (layer === null ? t : t.depth(int(layer))).a;
  };
  const n = normalize(vec3(h(-tx, 0).sub(h(tx, 0)).mul(k), h(0, -tx).sub(h(0, tx)).mul(k), 1));
  bakePass(N, vec4(n.mul(0.5).add(0.5), clamp(pat(uv()).r, 0, 1)), i);
}

/** Bakes `pats` ([pattern, normal strength]) into the layers of one array texture pair (layer = index). */
function bakeLayers(pats: readonly (readonly [Pattern, number])[], size: number): Baked {
  const A = bakeTarget(size, true, pats.length);
  const N = bakeTarget(size, true, pats.length);
  for (const [i, [pat, nstr]] of pats.entries()) bakeInto(A, N, pat, nstr, i);
  return { alb: A.texture, nrm: N.texture };
}

function bakeTex(pat: Pattern, size: number, nstr: number): Baked {
  const A = bakeTarget(size);
  const N = bakeTarget(size);
  bakeInto(A, N, pat, nstr, null);
  return { alb: A.texture, nrm: N.texture };
}

const PATTERNS = { ...BUILD_PATTERNS, ...GROUND_PATTERNS, ...ALPHA_PATTERNS };
/** Patterns of the triplanar surface materials: one 512² array texture pair, layer = index here. */
export const SURF_NAMES = [
  'rock',
  'timber',
  'bark',
  'planks',
  'bricks',
  'plaster',
  'thatch',
  'shingles',
  'cloth',
] as const;
export type SurfName = (typeof SURF_NAMES)[number];
type TexName = Exclude<keyof typeof PATTERNS, SurfName>;
/** Normal strength of each surface layer. */
const SURF_NSTR: Record<SurfName, number> = {
  rock: 3,
  timber: 2.5,
  bark: 3,
  planks: 3,
  bricks: 4,
  plaster: 2.5,
  thatch: 3,
  shingles: 4,
  cloth: 1.5,
};
/** Texture size and normal strength per pattern. */
const SPEC: Record<TexName, readonly [number, number]> = {
  dirt: [1024, 3],
  grass: [1024, 2.5],
  mud: [512, 2],
  cobble: [512, 4],
  forest: [512, 2.5],
  needles: [512, 1],
  blades: [256, 1],
  blood: [256, 1],
};

/** The shared baked texture set (plain 2D textures). */
export const TX = Object.fromEntries(
  Object.entries(SPEC).map(([k, [s, n]]) => [k, bakeTex(PATTERNS[k as TexName], s, n)]),
) as Record<TexName, Baked>;
/** The surface layers (array textures; sample with `.depth(layer)`). */
export const SURF = bakeLayers(
  SURF_NAMES.map((n) => [PATTERNS[n], SURF_NSTR[n]]),
  512,
);
