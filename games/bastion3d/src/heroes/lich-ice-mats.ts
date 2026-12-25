// Geometries and TSL for the frost knight's ice: spire and prison materials, and the glows (glowFamily members) of
// shards, cryo slashes and the frost nova.
import { type FxIn, fbm, shareGraph, sstep, uRgb } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  abs,
  atan,
  clamp,
  cos,
  exp,
  float,
  materialColor,
  mix,
  normalView,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;

function shiftedCone(
  r: number,
  h: number,
  segs: number,
  x: number,
  z: number,
  rx: number,
  rz: number,
): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(r, h, segs);
  g.translate(0, h * 0.48, 0);
  g.rotateX(rx);
  g.rotateZ(rz);
  g.translate(x, -0.05, z);
  return g;
}

/** Converts an indexed crystal geometry to crisp flat-shaded faceted crystal faces. */
function faceted(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  return g;
}

/** Jagged flat-faceted translucent 3D ice-crystal prison encasing a frozen zombie (radius ~0.55, height ~1.9). */
export function icePrisonGeo(): THREE.BufferGeometry {
  const core = new THREE.CylinderGeometry(0.36, 0.56, 1.38, 6, 1, false);
  core.translate(0, 0.69, 0);
  const cap = new THREE.ConeGeometry(0.36, 0.64, 6);
  cap.translate(0, 1.7, 0);
  return faceted(
    mergeGeometries([
      core,
      cap,
      shiftedCone(0.22, 0.96, 5, 0.36, 0.22, 0.34, -0.46),
      shiftedCone(0.2, 0.88, 5, -0.34, -0.2, -0.32, 0.44),
      shiftedCone(0.19, 0.82, 5, -0.18, 0.36, 0.42, 0.25),
    ]),
  );
}

/** Solid glacier ice over a Tripo piece's own maps: white cracks inside, light that gathers in the thin edges and the
 *  tips, frozen dirt at the root. It flares as it breaks out, then settles. */
function spireGraph({ t, seed }: FxIn): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial();
  const skin = materialColor;
  const pale = skin.dot(vec3(0.3, 0.5, 0.2));
  const clear = smoothstep(0.1, 0.35, pale);
  const rim = pow(abs(normalView.z).oneMinus(), 3);
  const thin = smoothstep(0, 1.1, positionGeometry.y);
  const deep = fbm(positionGeometry.mul(3.4).add(seed.mul(13)))
    .mul(0.5)
    .add(0.5);
  // frost lies in the bright parts of the map, the rest looks down into blue
  const frost = smoothstep(0.5, 0.95, pale.add(deep.sub(0.5).mul(0.5))).mul(thin.mul(0.55).add(0.3));
  m.colorNode = mix(skin.mul(0.45), mix(uRgb([0.012, 0.085, 0.2]), uRgb([0.3, 0.52, 0.66]), frost), clear);
  m.roughnessNode = mix(float(0.9), mix(float(0.1), float(0.42), frost), clear);
  const birth = sstep(0.16, 0, t);
  m.emissiveNode = mix(uRgb([0.004, 0.06, 0.16]), uRgb([0.3, 0.72, 1.05]), rim)
    .mul(deep.mul(0.7).add(0.3).add(birth.mul(1.6)))
    .mul(clear);
  return m;
}
let graph: THREE.MeshStandardNodeMaterial | undefined;
export function spireMat(src: THREE.MeshStandardMaterial): (i: FxIn) => THREE.MeshStandardNodeMaterial {
  return (i) => {
    const m = new THREE.MeshStandardNodeMaterial({ map: src.map, normalMap: src.normalMap, metalness: 0 });
    graph ??= spireGraph(i);
    shareGraph(graph, m);
    return m;
  };
}

/** Tumbling glowing crystalline ice shard & rising cold wisp (glowFamily member; half: both faces add). */
export function shardGlow({ t, seed }: FxIn): V3 {
  const fade = smoothstep(0, 0.08, t).mul(pow(t.oneMinus(), 1.25));
  const glint = sin(GU.uTime.mul(14).add(seed.mul(40)))
    .mul(0.3)
    .add(0.85);
  const col = mix(uRgb([0.32, 0.92, 1.75]), uRgb([0.92, 1.65, 2.2]), smoothstep(0.55, 1, glint));
  return col.mul(fade).mul(glint).mul(0.5);
}

/** Razor icy crescent slash arc for the runeblade freeze procs (E). */
export function slashGlow({ t }: FxIn): V3 {
  const p = positionGeometry.xz;
  const r = p.length();
  const ang = atan(p.y, p.x);
  const edge = smoothstep(0.65, 1.38, r).mul(sstep(1.48, 1.32, r));
  const sweep = smoothstep(-2.1, 0.2, ang.add(t.mul(2.4))).mul(sstep(2.2, 0.9, ang));
  const fade = smoothstep(0, 0.1, t).mul(pow(t.oneMinus(), 1.6));
  const col = mix(uRgb([0.22, 0.88, 1.85]), uRgb([0.9, 1.75, 2.3]), pow(edge, 2));
  return col.mul(edge.mul(1.9).add(0.15)).mul(sweep).mul(fade);
}

const band = (r: F, c: number, w: number): F => sstep(w * 2, w * 0.4, abs(r.sub(c)));

/** Frost Nova / Frost Wyrm crystalline frost-star fracture disc. */
export function frostNovaGlow({ t, seed }: FxIn): V3 {
  const p = positionGeometry.xz;
  const r = p.length();
  const front = float(1).sub(pow(clamp(t.div(0.26), 0, 1).oneMinus(), 3));
  const inside = sstep(0.02, -0.04, r.sub(front));
  const fade = pow(t.oneMinus(), 1.3);
  const ang = atan(p.y, p.x);
  const warp = fbm(vec3(p.mul(4.5), seed.mul(10))).mul(0.16);
  const star = pow(abs(cos(ang.mul(4).add(warp))), 10).mul(r.oneMinus().mul(0.85).add(0.15));
  const subStar = pow(abs(cos(ang.mul(8).add(0.39).sub(warp))), 16)
    .mul(smoothstep(0.1, 0.5, r))
    .mul(sstep(0.95, 0.55, r));
  const ring = exp(abs(r.sub(front)).mul(-24)).mul(1.9);
  const runes = band(r, 0.64, 0.008).mul(smoothstep(0.3, 0.65, sin(ang.mul(36).add(t.mul(4)))));
  const core = exp(r.mul(-6.5)).mul(1.25);
  const col = mix(uRgb([0.14, 0.66, 1.38]), uRgb([0.75, 1.45, 1.95]), ring.add(core).add(star).saturate());
  return col.mul(
    inside
      .mul(star.mul(1.1).add(subStar.mul(0.8)).add(runes.mul(1.1)).add(0.1))
      .add(ring)
      .add(core)
      .mul(fade),
  );
}

/** Shimmering translucent 3D ice-prison shader for live frozen zombies. */
export function prisonMat(): THREE.MeshStandardNodeMaterial {
  const fres = pow(abs(normalView.z).oneMinus(), 1.7);
  const veins = fbm(positionGeometry.mul(3.2).add(vec3(0, GU.uTime.mul(0.2), 0)))
    .mul(0.5)
    .add(0.5);
  const shimmer = cos(positionGeometry.y.mul(8).sub(GU.uTime.mul(3)))
    .mul(0.12)
    .add(0.92);
  const m = new THREE.MeshStandardNodeMaterial({
    color: 0x4db5f0,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    depthWrite: false,
  });
  m.emissiveNode = mix(uRgb([0.08, 0.45, 0.95]), uRgb([0.78, 1.58, 2.2]), fres)
    .mul(veins.mul(0.48).add(0.62))
    .mul(shimmer);
  m.opacityNode = clamp(fres.mul(0.56).add(0.22), 0, 0.84);
  return m;
}
