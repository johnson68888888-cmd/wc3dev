// GPU texture baking: renders TSL patterns into tiling albedo / normal maps once at load (no image files).
import { clamp, float, normalize, outputStruct, sqrt, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { compileAhead } from './compile-ahead.ts';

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
  // on the GPU from the start: materials that sample it may be compiled before it is drawn
  renderer.initRenderTarget(t);
  return t;
}

/** A material that bakes `out`: keep it to bake again (new uniform values) without compiling the shader again. */
export function bakeMaterial(out: THREE.Node): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false, depthTest: false, depthWrite: false });
  m.fragmentNode = out;
  return m;
}

/**
 * Renders `out` (a colour node of uv(), an outputStruct for MRT targets) into `layer` of the target at once.
 * A material from bakeMaterial is drawn and kept, a node's is disposed.
 */
export function bakePass(
  renderer: THREE.WebGPURenderer,
  target: THREE.RenderTarget,
  out: THREE.Node | THREE.Material,
  layer = 0,
): void {
  const m = out instanceof THREE.Material ? out : bakeMaterial(out);
  drawQuad(renderer, target, m, layer);
  if (m !== out) m.dispose();
}

function drawQuad(renderer: THREE.WebGPURenderer, target: THREE.RenderTarget, m: THREE.Material, layer: number): void {
  quad.material = m;
  renderer.setRenderTarget(target, layer);
  quad.render(renderer);
  renderer.setRenderTarget(null);
}

/** alb: rgb = sqrt(albedo), a = height (or alpha); nrm: rgb = tangent-space normal, a = roughness. */
export interface Baked {
  alb: THREE.Texture;
  nrm: THREE.Texture;
}

/** Bakes asked for and not drawn yet, and what to free after them. */
const queue: { draw: () => void; free: () => void }[] = [];

/** Queues `pat` for layer `layer` of T (albedo + height; `textures[1]`: roughness scratch) and N; null: 2D targets. */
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
  const m = bakeMaterial(outputStruct(vec4(sqrt(clamp(p.alb, 0, 1)), clamp(p.h, 0, 1)), vec4(clamp(p.r, 0, 1))));
  const n = normalPass(T, layer !== null);
  const draw = (): void => {
    drawQuad(renderer, T, m, i);
    n.tx.value = 1 / T.width;
    n.k.value = (nstr * T.width) / 256;
    n.li.value = i;
    n.h.value = T.textures[0];
    n.r.value = T.textures[1];
    drawQuad(renderer, N, n.m, i);
  };
  queue.push({ draw, free: () => m.dispose() });
}

/**
 * Draws the bakes asked for so far, their shaders compiled in parallel first: drawn at once, each would hold the GPU
 * process and every texture upload behind it (bastion3d: 650 ms). Materials may use the textures before this ends.
 */
export async function bakeQueued(renderer: THREE.WebGPURenderer): Promise<void> {
  const bakes = queue.splice(0);
  const draw = (): void => {
    for (const bake of bakes) bake.draw();
  };
  await compileAhead(renderer, draw);
  draw();
  for (const bake of bakes) bake.free();
}

/** The normal pass of one target kind and its inputs (set per bake). */
interface NormalPass {
  m: THREE.MeshBasicNodeMaterial;
  tx: THREE.UniformNode<'float', number>;
  k: THREE.UniformNode<'float', number>;
  li: THREE.UniformNode<'int', number>;
  h: THREE.TextureNode;
  r: THREE.TextureNode;
}
const normalPasses = new Map<boolean, NormalPass>();

/**
 * Normal (rgb) from the baked height's slopes, roughness (a) from the scratch. One material per kind (2D / array
 * targets) for every bake: a material disposed after its pass would release its program, so the next bake would
 * compile the same code again.
 */
function normalPass(T: THREE.RenderTarget, array: boolean): NormalPass {
  const had = normalPasses.get(array);
  if (had) return had;
  const n: NormalPass = {
    m: new THREE.MeshBasicNodeMaterial({ fog: false, depthTest: false, depthWrite: false }),
    tx: uniform(1),
    k: uniform(1),
    li: uniform(0, 'int'),
    h: texture(T.textures[0]),
    r: texture(T.textures[1]),
  };
  const at = (tex: THREE.TextureNode, d: THREE.Node<'vec2'>) => {
    const t = tex.sample(uv().add(d));
    return array ? t.depth(n.li) : t;
  };
  const h = (dx: THREE.Node<'float'>, dy: THREE.Node<'float'>) => at(n.h, vec2(dx, dy)).a;
  const zero = float(0);
  const { tx, k } = n;
  const nrm = normalize(
    vec3(h(tx.negate(), zero).sub(h(tx, zero)).mul(k), h(zero, tx.negate()).sub(h(zero, tx)).mul(k), 1),
  );
  n.m.fragmentNode = vec4(nrm.mul(0.5).add(0.5), at(n.r, vec2(0, 0)).r);
  normalPasses.set(array, n);
  return n;
}

/** Albedo target with a roughness scratch texture, and the normal target. */
function bakeTargets(
  renderer: THREE.WebGPURenderer,
  size: number,
  layers: number,
): [THREE.RenderTarget, THREE.RenderTarget] {
  return [bakeTarget(renderer, size, true, layers, 2), bakeTarget(renderer, size, true, layers)];
}

/** Queues `pats` ([pattern, normal strength]) as the layers of one array texture pair; `bakeQueued` draws them. */
export function bakeLayers(
  renderer: THREE.WebGPURenderer,
  pats: readonly (readonly [Pattern, number])[],
  size: number,
): Baked {
  const [T, N] = bakeTargets(renderer, size, pats.length);
  for (const [i, [pat, nstr]] of pats.entries()) bakeInto(renderer, T, N, pat, nstr, i);
  queue.push({ draw: () => {}, free: () => T.textures[1]?.dispose() });
  return { alb: T.texture, nrm: N.texture };
}

/** Queues `pat` for a size² 2D texture pair; nstr scales the normals' slope; `bakeQueued` draws it. */
export function bakeTexture(renderer: THREE.WebGPURenderer, pat: Pattern, size: number, nstr: number): Baked {
  const [T, N] = bakeTargets(renderer, size, 1);
  bakeInto(renderer, T, N, pat, nstr, null);
  queue.push({ draw: () => {}, free: () => T.textures[1]?.dispose() });
  return { alb: T.texture, nrm: N.texture };
}
