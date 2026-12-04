// Triplanar PBR material (TSL): world-space mapping of baked albedo / normal maps, for instanced pieces without UVs.
import {
  abs,
  cameraViewMatrix,
  clamp,
  dot,
  faceDirection,
  mix,
  normalize,
  normalWorldGeometry,
  positionWorld,
  pow,
  texture,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Baked } from './bake.ts';

type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;

export interface TriOpts {
  /** texture repeats per world unit */
  scale?: number;
  /** roughness range mapped from the baked roughness */
  rough?: readonly [number, number];
  nstr?: number;
  ao?: number;
  tint?: readonly [number, number, number];
  metal?: number;
  side?: THREE.Side;
}

/** Tangent normal of one projection, re-oriented around the world normal (whiteout blend). */
function axisNormal(t: V4, nstr: number, wn2: THREE.Node<'vec2'>, wz: THREE.Node<'float'>): V3 {
  const n = t.xyz.mul(2).sub(1);
  return vec3(n.xy.mul(nstr).add(wn2), abs(n.z).mul(wz));
}

export function triMat(T: Baked, o: TriOpts = {}): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({
    metalness: o.metal ?? 0,
    roughness: 1,
    side: o.side ?? THREE.FrontSide,
  });
  const wn = normalWorldGeometry;
  const bw0 = pow(abs(wn), vec3(4));
  const bw = bw0.div(dot(bw0, vec3(1)));
  const P = positionWorld.mul(o.scale ?? 1);
  const [ux, uy, uz] = [P.zy, P.xz, P.xy];
  const blend = (tex: THREE.Texture): [V4, V4, V4, V4] => {
    const [x, y, z] = [texture(tex, ux), texture(tex, uy), texture(tex, uz)];
    return [x, y, z, x.mul(bw.x).add(y.mul(bw.y)).add(z.mul(bw.z))];
  };
  const [, , , a] = blend(T.alb);
  const tint = vec3(...(o.tint ?? [1, 1, 1]));
  const ao = o.ao ?? 0.45;
  m.colorNode = vec4(
    a.rgb
      .mul(a.rgb)
      .mul(mix(1 - ao, 1, a.a))
      .mul(tint),
    1,
  );
  const [nx, ny, nz, nb] = blend(T.nrm);
  const [r0, r1] = o.rough ?? [0, 1];
  m.roughnessNode = clamp(mix(r0, r1, nb.a), 0.04, 1);
  const s = o.nstr ?? 1;
  const tx = axisNormal(nx, s, wn.zy, wn.x);
  const ty = axisNormal(ny, s, wn.xz, wn.y);
  const tz = axisNormal(nz, s, wn.xy, wn.z);
  const nw = normalize(tx.zyx.mul(bw.x).add(ty.xzy.mul(bw.y)).add(tz.mul(bw.z)));
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(nw, 0)).xyz).mul(faceDirection);
  return m;
}
