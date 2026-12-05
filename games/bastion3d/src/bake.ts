// GPU texture baking: renders TSL patterns into tiling albedo / normal maps once at load (no image files).
import { clamp, float, normalize, outputStruct, sqrt, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ALPHA_PATTERNS } from './bake-alpha.ts';
import { BUILD_PATTERNS } from './bake-build.ts';
import { GROUND_PATTERNS } from './bake-ground.ts';
import type { Pattern } from './bake-lib.ts';
import { renderer } from './render.ts';

const quad = new THREE.QuadMesh(new THREE.MeshBasicNodeMaterial());

/** A tiling bake target; `layers` > 1: array textures (sample with `.depth(layer)`); `count` > 1: MRT. */
export function bakeTarget(size: number, mips = true, layers = 1, count = 1): THREE.RenderTarget {
  const t = new THREE.RenderTarget(size, size, {
    count,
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

/** Renders `out` (a colour node of uv(); an outputStruct for MRT targets) into every texel of `target` (layer `layer`). */
export function bakePass(target: THREE.RenderTarget, out: THREE.Node, layer = 0): void {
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

/** Bakes `pat` into layer `layer` of T (albedo + height; `textures[1]`: roughness scratch) and N; null: 2D targets. */
function bakeInto(
  T: THREE.RenderTarget,
  N: THREE.RenderTarget,
  pat: Pattern,
  nstr: number,
  layer: number | null,
): void {
  const p = pat(uv());
  const i = layer ?? 0;
  // one pass evaluates the pattern into both targets, so each pattern compiles once
  bakePass(T, outputStruct(vec4(sqrt(clamp(p.alb, 0, 1)), clamp(p.h, 0, 1)), vec4(clamp(p.r, 0, 1))), i);
  bakePass(N, normalPass(T, nstr, layer), i);
}

/** Normal (rgb) from the baked height's slopes, roughness (a) from the scratch; its inputs are uniforms, so every
 * pattern shares this program. */
function normalPass(T: THREE.RenderTarget, nstr: number, layer: number | null): THREE.Node<'vec4'> {
  const tx = uniform(1 / T.width);
  const k = uniform((nstr * T.width) / 256);
  const li = uniform(layer ?? 0, 'int');
  const at = (tex: THREE.Texture | undefined, d: THREE.Node<'vec2'>) => {
    const t = texture(tex, uv().add(d));
    return layer === null ? t : t.depth(li);
  };
  const h = (dx: THREE.Node<'float'>, dy: THREE.Node<'float'>) => at(T.textures[0], vec2(dx, dy)).a;
  const zero = float(0);
  const n = normalize(
    vec3(h(tx.negate(), zero).sub(h(tx, zero)).mul(k), h(zero, tx.negate()).sub(h(zero, tx)).mul(k), 1),
  );
  return vec4(n.mul(0.5).add(0.5), at(T.textures[1], vec2(0, 0)).r);
}

/** Albedo target with a roughness scratch texture, and the normal target. */
function bakeTargets(size: number, layers: number): [THREE.RenderTarget, THREE.RenderTarget] {
  return [bakeTarget(size, true, layers, 2), bakeTarget(size, true, layers)];
}

/** Bakes `pats` ([pattern, normal strength]) into the layers of one array texture pair (layer = index). */
function bakeLayers(pats: readonly (readonly [Pattern, number])[], size: number): Baked {
  const [T, N] = bakeTargets(size, pats.length);
  for (const [i, [pat, nstr]] of pats.entries()) bakeInto(T, N, pat, nstr, i);
  T.textures[1]?.dispose();
  return { alb: T.texture, nrm: N.texture };
}

function bakeTex(pat: Pattern, size: number, nstr: number): Baked {
  const [T, N] = bakeTargets(size, 1);
  bakeInto(T, N, pat, nstr, null);
  T.textures[1]?.dispose();
  return { alb: T.texture, nrm: N.texture };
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
