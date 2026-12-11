// Geometries and WebGPU TSL shaders for frost knight 3D ice crystals, shards, summon pillars, cryo slashes & prisons.
import { type FxIn, fbm, sstep, uRgb } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { abs, atan, clamp, cos, mix, normalView, positionGeometry, pow, sin, smoothstep, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GU } from './uniforms.ts';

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

/** Asymmetric cluster of 3 crisp faceted hexagonal ice spires bursting out of the ground (base y = 0). */
export function spireClusterGeo(): THREE.BufferGeometry {
  return faceted(
    mergeGeometries([
      shiftedCone(0.24, 1.58, 6, 0, 0, 0.08, -0.06),
      shiftedCone(0.16, 1.05, 5, 0.2, 0.14, 0.34, -0.32),
      shiftedCone(0.14, 0.86, 5, -0.18, -0.1, -0.32, 0.36),
    ]),
  );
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

/** Translucent faceted glacial crystal shader for erupting 3D ice spires. */
export function spireMat({ t, seed }: FxIn): THREE.MeshStandardNodeMaterial {
  const fres = pow(abs(normalView.z).oneMinus(), 1.8);
  const tip = smoothstep(0.1, 1.4, positionGeometry.y);
  const veins = fbm(positionGeometry.mul(2.8).add(seed.mul(13)))
    .mul(0.5)
    .add(0.5);
  const fade = smoothstep(0, 0.08, t).mul(sstep(1, 0.72, t));
  const m = new THREE.MeshStandardNodeMaterial({
    color: 0x3b9ee0,
    roughness: 0.14,
    metalness: 0.12,
    transparent: true,
    depthWrite: false,
  });
  m.emissiveNode = mix(uRgb([0.1, 0.48, 0.95]), uRgb([0.85, 1.65, 2.25]), fres.add(tip.mul(0.55)).saturate())
    .mul(veins.mul(0.45).add(0.7))
    .mul(fade);
  m.opacityNode = clamp(fade.mul(fres.mul(0.35).add(0.58)), 0, 0.92);
  return m;
}

/** Tumbling glowing crystalline ice shard & rising cold wisp material. */
export function shardMat({ t, seed }: FxIn): THREE.MeshBasicNodeMaterial {
  const fade = smoothstep(0, 0.08, t).mul(pow(t.oneMinus(), 1.25));
  const glint = sin(GU.uTime.mul(14).add(seed.mul(40)))
    .mul(0.3)
    .add(0.85);
  const col = mix(uRgb([0.32, 0.92, 1.75]), uRgb([0.92, 1.65, 2.2]), smoothstep(0.55, 1, glint));
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
  });
  m.forceSinglePass = true;
  m.colorNode = vec4(col.mul(fade).mul(glint), 1);
  return m;
}

/** Swirling vertical necromantic soul-pillar for Raise Ghouls (W). */
export function summonPillarMat({ t, seed }: FxIn): THREE.MeshBasicNodeMaterial {
  const p = positionGeometry;
  const h = clamp(p.y.div(2.8), 0, 1);
  const ang = atan(p.z, p.x);
  const swirl = sin(ang.mul(6).add(h.mul(9)).sub(GU.uTime.mul(7)).add(seed.mul(12)))
    .mul(0.5)
    .add(0.5);
  const env = smoothstep(0, 0.14, h)
    .mul(sstep(1, 0.15, h))
    .mul(smoothstep(0, 0.12, t))
    .mul(sstep(1, 0.35, t));
  const col = mix(uRgb([0.1, 0.72, 0.88]), uRgb([0.55, 1.55, 1.95]), pow(swirl, 2));
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  m.forceSinglePass = true;
  m.colorNode = vec4(col.mul(swirl.mul(0.95).add(0.25)).mul(env).mul(1.3), 1);
  return m;
}

/** Razor icy crescent slash arc for the runeblade freeze procs (E). */
export function slashMat({ t }: FxIn): THREE.MeshBasicNodeMaterial {
  const p = positionGeometry.xz;
  const r = p.length();
  const ang = atan(p.y, p.x);
  const edge = smoothstep(0.65, 1.38, r).mul(sstep(1.48, 1.32, r));
  const sweep = smoothstep(-2.1, 0.2, ang.add(t.mul(2.4))).mul(sstep(2.2, 0.9, ang));
  const fade = smoothstep(0, 0.1, t).mul(pow(t.oneMinus(), 1.6));
  const col = mix(uRgb([0.22, 0.88, 1.85]), uRgb([0.9, 1.75, 2.3]), pow(edge, 2));
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  m.forceSinglePass = true;
  m.colorNode = vec4(col.mul(edge.mul(1.9).add(0.15)).mul(sweep).mul(fade), 1);
  return m;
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
