// GPU texture baking: renders TSL patterns into tiling albedo / normal maps once at load (no image files).
import { clamp, float, normalize, outputStruct, sqrt, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';

/** One texel of a pattern: albedo (linear), height (or alpha) and roughness, all about [0, 1]. */
export interface Texel {
  alb: THREE.Node<'vec3'>;
  h: THREE.Node<'float'>;
  r: THREE.Node<'float'>;
}
export type Pattern = (uv: THREE.Node<'vec2'>) => Texel;

const quad = new THREE.QuadMesh(new THREE.MeshBasicNodeMaterial());

/** A tiling bake target; `layers` > 1: array textures (sample with `.depth(layer)`); `count` > 1: MRT. */
export function bakeTarget(
  renderer: THREE.WebGPURenderer,
  size: number,
  mips = true,
  layers = 1,
  count = 1,
): THREE.RenderTarget {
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
export function bakePass(renderer: THREE.WebGPURenderer, target: THREE.RenderTarget, out: THREE.Node, layer = 0): void {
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
  renderer: THREE.WebGPURenderer,
  T: THREE.RenderTarget,
  N: THREE.RenderTarget,
  pat: Pattern,
  nstr: number,
  layer: number | null,
): void {
  const p = pat(uv());
  const i = layer ?? 0;
  // one pass evaluates the pattern into both targets, so each pattern compiles once
  bakePass(renderer, T, outputStruct(vec4(sqrt(clamp(p.alb, 0, 1)), clamp(p.h, 0, 1)), vec4(clamp(p.r, 0, 1))), i);
  bakePass(renderer, N, normalPass(T, nstr, layer), i);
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
function bakeTargets(
  renderer: THREE.WebGPURenderer,
  size: number,
  layers: number,
): [THREE.RenderTarget, THREE.RenderTarget] {
  return [bakeTarget(renderer, size, true, layers, 2), bakeTarget(renderer, size, true, layers)];
}

/** Bakes `pats` ([pattern, normal strength]) into the layers of one array texture pair (layer = index). */
export function bakeLayers(
  renderer: THREE.WebGPURenderer,
  pats: readonly (readonly [Pattern, number])[],
  size: number,
): Baked {
  const [T, N] = bakeTargets(renderer, size, pats.length);
  for (const [i, [pat, nstr]] of pats.entries()) bakeInto(renderer, T, N, pat, nstr, i);
  T.textures[1]?.dispose();
  return { alb: T.texture, nrm: N.texture };
}

/** Bakes `pat` into a size² 2D texture pair; nstr scales the normals' slope. */
export function bakeTexture(renderer: THREE.WebGPURenderer, pat: Pattern, size: number, nstr: number): Baked {
  const [T, N] = bakeTargets(renderer, size, 1);
  bakeInto(renderer, T, N, pat, nstr, null);
  T.textures[1]?.dispose();
  return { alb: T.texture, nrm: N.texture };
}
