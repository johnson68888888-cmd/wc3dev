// GPU texture baking: renders TSL patterns into tiling albedo / normal maps once at load (no image files).
import { clamp, normalize, sqrt, texture, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ALPHA_PATTERNS } from './bake-alpha.ts';
import { BUILD_PATTERNS } from './bake-build.ts';
import { GROUND_PATTERNS } from './bake-ground.ts';
import type { Pattern } from './bake-lib.ts';
import { renderer } from './render.ts';

const quad = new THREE.QuadMesh(new THREE.MeshBasicNodeMaterial());

export function bakeTarget(size: number, mips = true): THREE.RenderTarget {
  const t = new THREE.RenderTarget(size, size, {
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

/** Renders `out` (a fragment colour node of uv()) into every texel of `target`. */
export function bakePass(target: THREE.RenderTarget, out: THREE.Node<'vec4'>): void {
  const m = new THREE.MeshBasicNodeMaterial({ fog: false, depthTest: false, depthWrite: false });
  m.fragmentNode = out;
  quad.material = m;
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(null);
  m.dispose();
}

/** alb: rgb = sqrt(albedo), a = height (or alpha); nrm: rgb = tangent-space normal, a = roughness. */
export interface Baked {
  alb: THREE.Texture;
  nrm: THREE.Texture;
}

function bakeTex(pat: Pattern, size: number, nstr: number): Baked {
  const A = bakeTarget(size);
  const N = bakeTarget(size);
  const p = pat(uv());
  bakePass(A, vec4(sqrt(clamp(p.alb, 0, 1)), clamp(p.h, 0, 1)));
  const tx = 1 / size;
  const k = (nstr * size) / 256;
  const h = (dx: number, dy: number) => texture(A.texture, uv().add(vec2(dx, dy))).a;
  const n = normalize(vec3(h(-tx, 0).sub(h(tx, 0)).mul(k), h(0, -tx).sub(h(0, tx)).mul(k), 1));
  bakePass(N, vec4(n.mul(0.5).add(0.5), clamp(pat(uv()).r, 0, 1)));
  return { alb: A.texture, nrm: N.texture };
}

const PATTERNS = { ...BUILD_PATTERNS, ...GROUND_PATTERNS, ...ALPHA_PATTERNS };
type TexName = keyof typeof PATTERNS;
/** Texture size and normal strength per pattern. */
const SPEC: Record<TexName, readonly [number, number]> = {
  planks: [512, 3],
  timber: [512, 2.5],
  bark: [512, 3],
  bricks: [512, 4],
  shingles: [512, 4],
  thatch: [512, 3],
  plaster: [512, 2.5],
  rock: [512, 3],
  dirt: [1024, 3],
  grass: [1024, 2.5],
  mud: [512, 2],
  cobble: [512, 4],
  forest: [512, 2.5],
  needles: [512, 1],
  blades: [256, 1],
  blood: [256, 1],
};

/** The shared baked texture set. */
export const TX = Object.fromEntries(
  Object.entries(SPEC).map(([k, [s, n]]) => [k, bakeTex(PATTERNS[k as TexName], s, n)]),
) as Record<TexName, Baked>;
