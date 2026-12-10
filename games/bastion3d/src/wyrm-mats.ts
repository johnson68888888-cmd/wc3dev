// Frost Wyrm (冰霜巨龙) WebGPU TSL materials & procedural mesh primitives: ancient glacial dragon bone, crystalline
// ice spines, frost-veined tattered bat-wing membrane, blazing soul-core, dual-layer Frost Breath & scalloped panels.
import { tubeGeo, type Vec3 } from '@wc3dev/procgeo';
import { fbm, sstep, uRgb } from '@wc3dev/render';
import {
  abs,
  atan,
  clamp,
  float,
  mix,
  normalView,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { LCOL } from './hero-look.ts';
import { GU } from './uniforms.ts';

function buildBoneMat(): THREE.MeshStandardNodeMaterial {
  // Procedural weathered ancient glacial dragon-bone: fbm crevice darkening + icy cyan Fresnel edge sheen
  const wear = fbm(positionGeometry.mul(2.8)).mul(0.5).add(0.5);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.52, metalness: 0.18 });
  m.colorNode = vec4(mix(uRgb([0.16, 0.22, 0.29]), uRgb([0.52, 0.62, 0.72]), wear), 1);
  m.roughnessNode = mix(float(0.66), float(0.36), wear);
  m.emissiveNode = uRgb([0.05, 0.22, 0.38]).mul(pow(abs(normalView.z).oneMinus(), 2.2));
  return m;
}
export const boneMat = buildBoneMat();

export const iceMat = new THREE.MeshStandardNodeMaterial({
  color: 0x5cc9f8,
  roughness: 0.14,
  metalness: 0.1,
  transparent: true,
  opacity: 0.88,
});
iceMat.emissiveNode = mix(uRgb([0.14, 0.56, 1.05]), uRgb([0.78, 1.55, 2.1]), pow(abs(normalView.z).oneMinus(), 1.6));

function buildWingMat(): THREE.MeshStandardNodeMaterial {
  const U = uv();
  const n = fbm(vec3(U.mul(vec2(7, 5)), 0.35))
    .mul(0.5)
    .add(0.5);
  const veins = pow(
    sin(U.x.mul(18).add(n.mul(3.5)))
      .mul(0.5)
      .add(0.5),
    6,
  ).mul(sstep(1, 0.15, U.y));
  const tatter = smoothstep(0.14, 0.44, n.sub(smoothstep(0.62, 1, U.y).mul(0.32)));
  const rim = pow(abs(normalView.z).oneMinus(), 1.4).add(veins.mul(0.85));
  const m = new THREE.MeshStandardNodeMaterial({
    color: 0x0f2d4a,
    roughness: 0.32,
    metalness: 0.1,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  m.emissiveNode = mix(uRgb([0.05, 0.26, 0.52]), uRgb([0.4, 1.12, 1.72]), rim.saturate()).mul(0.76);
  m.opacityNode = clamp(tatter.mul(float(0.92).sub(U.y.mul(0.16))), 0, 0.92);
  return m;
}
export const wingMat = buildWingMat();

export const coreMat = new THREE.MeshBasicNodeMaterial({ fog: false });
const corePulse = sin(GU.uTime.mul(5.5)).mul(0.22).add(0.96);
coreMat.colorNode = vec4(uRgb(LCOL.frost).mul(2.15).mul(corePulse), 1);

export function wyrmPart(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: readonly [number, number, number] = [0, 0, 0],
  rot: readonly [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  return m;
}

export function boneTube(pts: readonly Vec3[], r0: number, r1: number, tub = 6, rad = 6): THREE.Mesh {
  return new THREE.Mesh(
    tubeGeo(pts, (t) => r0 + (r1 - r0) * t, { tub, rad, lump: 0.06, cap0: true, cap1: true }),
    boneMat,
  );
}

/** Subdivided bat-wing membrane panel between leading edge (a0..a1) and scalloped concave trailing edge (b0..b1). */
export function scallopedPanel(a0: Vec3, a1: Vec3, b1: Vec3, b0: Vec3, sag: number, lift = 0.08): THREE.BufferGeometry {
  const segU = 6;
  const segV = 4;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const lx = a0[0] + (a1[0] - a0[0]) * u;
      const ly = a0[1] + (a1[1] - a0[1]) * u;
      const lz = a0[2] + (a1[2] - a0[2]) * u;
      const tx = b0[0] + (b1[0] - b0[0]) * u;
      const ty = b0[1] + (b1[1] - b0[1]) * u;
      const tz = b0[2] + (b1[2] - b0[2]) * u;
      const arch = Math.sin(u * Math.PI) * sag * v * v;
      const k = Math.max(0, v - arch);
      pos.push(
        lx + (tx - lx) * k,
        ly + (ty - ly) * k + Math.sin(v * Math.PI) * lift * Math.sin(u * Math.PI),
        lz + (tz - lz) * k,
      );
      uvs.push(u, v);
    }
  }
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const i = iv * (segU + 1) + iu;
      idx.push(i, i + 1, i + segU + 2, i, i + segU + 2, i + segU + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function breathAdditive(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  m.forceSinglePass = true;
  return m;
}

/** Dual-layer Frost Breath meshes: wide fbm cryo-turbulence cone + tight blazing white-cyan core lance. */
export function buildBreath(): {
  breathOuter: THREE.Mesh;
  breathInner: THREE.Mesh;
  breathK: THREE.UniformNode<'float'>;
} {
  const breathK = uniform(0);
  const bLen = positionGeometry.z;
  const ang = atan(positionGeometry.y, positionGeometry.x);
  const swirl = fbm(vec3(ang.mul(2.4), bLen.mul(5.5).sub(GU.uTime.mul(10)), GU.uTime.mul(1.8)))
    .mul(0.5)
    .add(0.5);
  const soft = pow(abs(normalView.z), 1.45);
  const env = smoothstep(0, 0.1, bLen).mul(sstep(1, 0.18, bLen));
  const outerMat = breathAdditive();
  outerMat.colorNode = vec4(
    mix(uRgb([0.09, 0.52, 1.18]), uRgb([0.48, 1.05, 1.55]), swirl)
      .mul(swirl.mul(0.75).add(0.3))
      .mul(soft)
      .mul(env)
      .mul(0.82)
      .mul(breathK),
    1,
  );
  const innerMat = breathAdditive();
  const wave = sin(bLen.mul(18).sub(GU.uTime.mul(40)))
    .mul(0.18)
    .add(0.88);
  innerMat.colorNode = vec4(
    uRgb([0.52, 1.18, 1.72])
      .mul(wave)
      .mul(pow(abs(normalView.z), 1.85))
      .mul(env)
      .mul(0.76)
      .mul(breathK),
    1,
  );

  // Note: rotateX(+PI/2) maps +Y (radiusTop) to +Z (far ground end) and -Y (radiusBottom) to z=0 (Wyrm's open maw).
  const outerGeo = new THREE.CylinderGeometry(1.72, 0.13, 1, 20, 6, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const innerGeo = new THREE.CylinderGeometry(0.46, 0.055, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const breathOuter = new THREE.Mesh(outerGeo, outerMat);
  const breathInner = new THREE.Mesh(innerGeo, innerMat);
  for (const b of [breathOuter, breathInner]) {
    b.visible = false;
    b.frustumCulled = false;
    b.renderOrder = 3;
  }
  return { breathOuter, breathInner, breathK };
}
