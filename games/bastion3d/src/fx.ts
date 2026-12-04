// One-shot effects: shock rings, impact flashes, flying debris, ground cracks, blood decals, flames; stepFx drives them.
import { noise3, smooth, TAU } from '@wc3dev/core';
import { blobGeo, lumpy, V3 } from '@wc3dev/procgeo';
import { fbm, snoise, sstep } from '@wc3dev/render';
import {
  abs,
  attribute,
  dot,
  length,
  mix,
  modelPosition,
  positionGeometry,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { TX } from './bake.ts';
import { _dummy } from './bars.ts';
import { M } from './materials.ts';
import { emit, FX, R, stepParticles } from './particles.ts';
import { camera, scene } from './render.ts';
import { GU, IMP_SLOTS, IMPACTS } from './uniforms.ts';

interface Shock {
  m: THREE.Mesh;
  uT: THREE.UniformNode<'float', number>;
  t: number;
  life: number;
  size: number;
}
/** Expanding ground ring with a noisy band; `inner` sets the band width. */
function makeShock(color: THREE.Color, blending: THREE.Blending, inner: number): Shock {
  const uT = uniform(1);
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending, fog: false });
  const p = positionGeometry.xz;
  const r = length(p);
  const n = snoise(vec3(p.mul(5), uT.mul(3)))
    .mul(0.5)
    .add(0.5);
  const band = smoothstep(inner, 0.93, r).mul(sstep(1, 0.94, r));
  mat.colorNode = vec4(vec3(color.r, color.g, color.b), band.mul(uT.oneMinus()).mul(n.mul(0.45).add(0.55)));
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), mat);
  m.visible = false;
  m.renderOrder = 2;
  scene.add(m);
  return { m, uT, t: 1, life: 1, size: 10 };
}
const HOT = new THREE.Color(2.2, 1.0, 0.35);
const DUST = new THREE.Color(0.09, 0.08, 0.065);
const shocks = Array.from({ length: 6 }, (_, i) =>
  i % 2 ? makeShock(DUST, THREE.NormalBlending, 0.45) : makeShock(HOT, THREE.AdditiveBlending, 0.82),
);
let shockI = 0;
/** Dust ring (and a hot inner ring unless `hot` is false). */
export function fxShock(x: number, z: number, size: number, hot = true): void {
  for (let s = hot ? 0 : 1; s < 2; s++) {
    let k = shockI;
    while (k % 2 !== s) k++;
    const sh = shocks[k % shocks.length];
    shockI = k + 1;
    sh.t = 0;
    sh.size = size * (s ? 0.75 : 1);
    sh.life = s ? 1.5 : 0.7;
    sh.m.position.set(x, s ? 0.1 : 0.06, z);
    sh.m.visible = true;
  }
}
function stepShocks(dt: number): void {
  for (const s of shocks) {
    if (!s.m.visible) continue;
    s.t += dt / s.life;
    const e = 1 - (1 - Math.min(1, s.t)) ** 3;
    s.m.scale.setScalar(s.size * e + 0.3);
    s.uT.value = Math.min(1, s.t);
    if (s.t >= 1) s.m.visible = false;
  }
}

const flashLights = [0, 1, 2].map(() => {
  const L = new THREE.PointLight(0xff7a30, 0, 16, 2);
  scene.add(L);
  return L;
});
let flashI = 0;
export function fxFlash(x: number, y: number, z: number, power: number): void {
  const L = flashLights[flashI++ % flashLights.length];
  L.position.set(x, y, z);
  L.intensity = power;
}

const DEB = 120;
const debrisMesh = new THREE.InstancedMesh(blobGeo(lumpy(1, 0.7, 0.9, 0.4, 2), 10, 8), M.rock, DEB);
debrisMesh.castShadow = true;
debrisMesh.frustumCulled = false;
scene.add(debrisMesh);
const debris = Array.from({ length: DEB }, () => ({
  p: new V3(),
  v: new V3(),
  r: new V3(),
  w: new V3(),
  s: 0,
  life: 0,
}));
let debI = 0;
/** Rocks and splinters thrown up from (x, z). */
export function fxDebris(x: number, z: number, n: number, spd = 6, size = 0.15): void {
  for (let i = 0; i < n; i++) {
    const d = debris[debI++ % DEB];
    const a = R() * TAU;
    const s = 2 + R() * spd;
    d.p.set(x + Math.cos(a) * 0.6, 0.3, z + Math.sin(a) * 0.6);
    d.v.set(Math.cos(a) * s, 4 + R() * 7, Math.sin(a) * s);
    d.r.set(R() * 6, R() * 6, R() * 6);
    d.w.set(R() * 10 - 5, R() * 10 - 5, R() * 10 - 5);
    d.s = size * (0.4 + R() * R() * 1.6);
    d.life = 5 + R() * 2;
  }
}
function stepDebris(dt: number): void {
  for (let i = 0; i < DEB; i++) {
    const d = debris[i];
    if (d.life > 0) {
      d.life -= dt;
      d.v.y -= 16 * dt;
      d.p.addScaledVector(d.v, dt);
      d.r.addScaledVector(d.w, dt);
      if (d.p.y < d.s * 0.5) {
        d.p.y = d.s * 0.5;
        d.v.y *= -0.3;
        d.v.x *= 0.55;
        d.v.z *= 0.55;
        d.w.multiplyScalar(0.6);
      }
      _dummy.position.copy(d.p);
      _dummy.rotation.set(d.r.x, d.r.y, d.r.z);
      _dummy.scale.setScalar(d.s * smooth(0, 1.5, d.life));
    } else _dummy.scale.setScalar(0);
    _dummy.updateMatrix();
    debrisMesh.setMatrixAt(i, _dummy.matrix);
  }
  debrisMesh.instanceMatrix.needsUpdate = true;
}

let impI = 0;
/** Ground cracks at (x, z): cycles through the ground shader's impact slots. */
export function fxCrack(x: number, z: number, strength = 1): void {
  IMP_SLOTS[impI].set(x, z, GU.uTime.value, strength);
  impI = (impI + 1) % IMPACTS;
}

const DECAL_MAX = 900;
const decalBorn = new THREE.InstancedBufferAttribute(new Float32Array(DECAL_MAX).fill(-999), 1);
/** Blood pools on the ground; fade in fast, out over a minute and a half. */
function decalMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.01 });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  const age = GU.uTime.sub(attribute<'float'>('aBorn', 'float'));
  const fade = smoothstep(0, 0.25, age).mul(smoothstep(60, 90, age).oneMinus());
  const t = texture(TX.blood.alb, uv());
  m.colorNode = vec4(t.rgb.mul(t.rgb).mul(0.6), smoothstep(0.3, 0.6, t.a).mul(fade).mul(0.85));
  return m;
}
const decalGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
decalGeo.setAttribute('aBorn', decalBorn);
const decalMesh = new THREE.InstancedMesh(decalGeo, decalMat(), DECAL_MAX);
decalMesh.frustumCulled = false;
decalMesh.renderOrder = 1;
scene.add(decalMesh);
{
  const m = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < DECAL_MAX; i++) decalMesh.setMatrixAt(i, m);
}
let decalI = 0;
export function fxDecal(x: number, z: number, s: number): void {
  const i = decalI++ % DECAL_MAX;
  _dummy.position.set(x, 0.03, z);
  _dummy.rotation.set(0, R() * TAU, 0);
  _dummy.scale.set(s, 1, s * (0.8 + R() * 0.4));
  _dummy.updateMatrix();
  decalMesh.setMatrixAt(i, _dummy.matrix);
  decalMesh.instanceMatrix.needsUpdate = true;
  (decalBorn.array as Float32Array)[i] = GU.uTime.value;
  decalBorn.needsUpdate = true;
}

/** Billboard flame shared by every torch / fire; the noise seed comes from the flame's world position. */
function flameMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.blending = THREE.AdditiveBlending;
  m.side = THREE.DoubleSide;
  const p = vec2(uv().x.mul(2).sub(1), uv().y);
  const seed = dot(modelPosition, vec3(1.7, 0.31, 2.3));
  const n = fbm(vec3(p.x.mul(2.2), p.y.mul(2.5).sub(GU.uTime.mul(2.8)), seed));
  const w = p.y.oneMinus().mul(0.62).add(0.04);
  const x = abs(p.x.add(n.mul(0.35).mul(p.y)));
  const body = smoothstep(w.mul(0.25), w, x)
    .oneMinus()
    .mul(sstep(1, 0.2, p.y.add(n.mul(0.35))))
    .mul(smoothstep(0, 0.12, p.y));
  const col = mix(vec3(1, 0.18, 0.02), vec3(1, 0.75, 0.35), smoothstep(0.3, 0.9, body));
  m.colorNode = vec4(col.mul(body).mul(5), body);
  return m;
}
const FLAME_MAT = flameMat();
export interface Flame {
  mesh: THREE.Mesh;
  light: THREE.PointLight | null;
  s: number;
  seed: number;
}
const flames: Flame[] = [];
/** Adds a flame (and a flickering light) to `parent`; it is dropped once removed from the scene graph. */
export function addFlame(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, light = true): Flame {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.6 * s, 1.0 * s), FLAME_MAT);
  fl.position.set(x, y + 0.45 * s, z);
  parent.add(fl);
  let L: THREE.PointLight | null = null;
  if (light) {
    L = new THREE.PointLight(0xff7a2e, 18 * s, 16 * s, 2);
    L.position.set(x, y + 0.5 * s, z);
    parent.add(L);
  }
  const f = { mesh: fl, light: L, s, seed: R() * 10 };
  flames.push(f);
  return f;
}
const _wp = new V3();
function stepFlames(): void {
  const t = GU.uTime.value;
  for (let i = flames.length - 1; i >= 0; i--) {
    const f = flames[i];
    const parent = f.mesh.parent;
    if (!parent) {
      flames.splice(i, 1);
      continue;
    }
    f.mesh.getWorldPosition(_wp);
    f.mesh.rotation.y = Math.atan2(camera.position.x - _wp.x, camera.position.z - _wp.z) - parent.rotation.y;
    if (f.light) f.light.intensity = 18 * f.s * (0.8 + 0.2 * noise3(t * 7, f.seed, 0));
    if (R() >= 0.08) continue;
    const ex = _wp.x + (R() - 0.5) * 0.3;
    const ez = _wp.z + (R() - 0.5) * 0.3;
    emit(
      FX.embers,
      ex,
      _wp.y + 0.3,
      ez,
      (R() - 0.5) * 0.5,
      1 + R() * 1.4,
      (R() - 0.5) * 0.5,
      1.5 + R() * 2,
      0.04 + R() * 0.04,
    );
  }
}

export function stepFx(dt: number): void {
  stepParticles(dt);
  stepShocks(dt);
  for (const L of flashLights) L.intensity *= Math.exp(-dt * 6);
  stepDebris(dt);
  stepFlames();
}
