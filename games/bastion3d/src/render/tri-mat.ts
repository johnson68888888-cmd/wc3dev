// Triplanar PBR material (TSL): world-space mapping of baked array-texture layers, for instanced pieces without UVs.

import { type Baked, opaque } from '@wc3dev/render';
import {
  abs,
  attribute,
  cameraViewMatrix,
  clamp,
  dot,
  faceDirection,
  mix,
  normalize,
  normalWorldGeometry,
  positionWorld,
  pow,
  renderGroup,
  texture,
  uniform,
  uniformArray,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

/** Numbers of one surface layer. */
export interface TriLayer {
  /** texture repeats per world unit */
  scale?: number;
  /** roughness range mapped from the baked roughness */
  rough?: readonly [number, number];
  nstr?: number;
  ao?: number;
  tint?: readonly [number, number, number];
  /** baked texture layer to sample; defaults to this layer's own index */
  tex?: number;
  metal?: number;
  /** emissive colour (HDR) */
  glow?: readonly [number, number, number];
  /** share of `glow` left in daylight (× mix(dayGlow, 1, GU.uNight)); default 1 = always full */
  dayGlow?: number;
}

/** Vertex attribute holding the surface layer of merged multi-layer geometry. */
export const LAYER_ATTR = 'layer';

/** Tangent normal of one projection, re-oriented around the world normal (whiteout blend). */
function axisNormal(t: V4, nstr: F, wn2: THREE.Node<'vec2'>, wz: F): V3 {
  const n = t.xyz.mul(2).sub(1);
  return vec3(n.xy.mul(nstr).add(wn2), abs(n.z).mul(wz));
}

/**
 * Per-layer numbers as uniform arrays: (scale, rough0, rough1, nstr), (tint, ao), (glow, metal), texture layer, day
 * glow. Uploaded once per render (renderGroup): an array in the default group is sent again for every object.
 */
function layerParams(
  layers: readonly TriLayer[],
  li: THREE.Node<'int'>,
): [V4, V4, V4, THREE.Node<'int'>, THREE.Node<'float'>] {
  const a = layers.map((l) => new THREE.Vector4(l.scale ?? 1, l.rough?.[0] ?? 0, l.rough?.[1] ?? 1, l.nstr ?? 1));
  const b = layers.map((l) => new THREE.Vector4(...(l.tint ?? [1, 1, 1]), l.ao ?? 0.45));
  const c = layers.map((l) => new THREE.Vector4(...(l.glow ?? [0, 0, 0]), l.metal ?? 0));
  const t = layers.map((l, i) => l.tex ?? i);
  const d = layers.map((l) => l.dayGlow ?? 1);
  const at = <T extends 'vec4' | 'float'>(v: (T extends 'vec4' ? THREE.Vector4 : number)[], type: T) =>
    uniformArray<T>(v, type).setGroup(renderGroup).element(li);
  return [at(a, 'vec4'), at(b, 'vec4'), at(c, 'vec4'), at(t, 'float').toInt(), at(d, 'float')];
}

/**
 * Triplanar material over the array textures `T`: surface `layer` of `layers`, or null for the per-vertex
 * `LAYER_ATTR` (one material, one draw call for geometry merged from several surfaces).
 */
export function triMat(T: Baked, layers: readonly TriLayer[], layer: number | null): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 1 });
  // a fixed layer is a uniform, not a constant, so every single-layer material shares one shader program
  const li = layer === null ? attribute<'float'>(LAYER_ATTR).round().toInt() : uniform(layer, 'int');
  const [pa, pb, pc, ti, pd] = layerParams(layers, li);
  const wn = normalWorldGeometry;
  const bw0 = pow(abs(wn), vec3(4));
  const bw = bw0.div(dot(bw0, vec3(1)));
  const P = positionWorld.mul(pa.x);
  const [ux, uy, uz] = [P.zy, P.xz, P.xy];
  const blend = (tex: THREE.Texture): [V4, V4, V4, V4] => {
    const [x, y, z] = [texture(tex, ux).depth(ti), texture(tex, uy).depth(ti), texture(tex, uz).depth(ti)];
    return [x, y, z, x.mul(bw.x).add(y.mul(bw.y)).add(z.mul(bw.z))];
  };
  const [, , , a] = blend(T.alb);
  m.colorNode = opaque(
    a.rgb
      .mul(a.rgb)
      .mul(mix(pb.w.oneMinus(), 1, a.a))
      .mul(pb.xyz),
  );
  m.emissiveNode = pc.xyz.mul(mix(pd, 1, GU.uNight));
  m.metalnessNode = pc.w;
  const [nx, ny, nz, nb] = blend(T.nrm);
  m.roughnessNode = clamp(mix(pa.y, pa.z, nb.a), 0.04, 1);
  const tx = axisNormal(nx, pa.w, wn.zy, wn.x);
  const ty = axisNormal(ny, pa.w, wn.xz, wn.y);
  const tz = axisNormal(nz, pa.w, wn.xy, wn.z);
  const nw = normalize(tx.zyx.mul(bw.x).add(ty.xzy.mul(bw.y)).add(tz.mul(bw.z)));
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(nw, 0)).xyz).mul(faceDirection);
  return m;
}
