// One-shot effects: shock rings, impact flashes, flying debris, ground cracks, blood decals; stepFx drives them.
import { TAU } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { Debris, ShockRings } from '@wc3dev/render';
import { attribute, smoothstep, texture, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { TX } from './bake.ts';
import { _dummy } from './bars.ts';
import { M } from './materials.ts';
import { stepFlames } from './flames.ts';
import { R, stepParticles } from './particles.ts';
import { scene } from './render.ts';
import { GU, IMPACTS } from './uniforms.ts';

const hotRings = new ShockRings(3, new THREE.Color(2.2, 1.0, 0.35), THREE.AdditiveBlending, 0.82);
const dustRings = new ShockRings(3, new THREE.Color(0.09, 0.08, 0.065), THREE.NormalBlending, 0.45);
scene.add(hotRings.group, dustRings.group);
/** Dust ring (and a hot inner ring unless `hot` is false). */
export function fxShock(x: number, z: number, size: number, hot = true): void {
  if (hot) hotRings.fire(x, 0.06, z, size, 0.7);
  dustRings.fire(x, 0.1, z, size * 0.75, 1.5);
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

/** Rocks and splinters thrown up from (x, z). */
const debris = new Debris(blobGeo(lumpy(1, 0.7, 0.9, 0.4, 2), 10, 8), M.rock, 120, R);
scene.add(debris.mesh);
export function fxDebris(x: number, z: number, n: number, spd = 6, size = 0.15): void {
  debris.burst(x, 0.3, z, n, spd, size * 0.4, size * 2, 5);
}

/** Ground cracks at (x, z): cycles through the ground shader's impact slots. */
export function fxCrack(x: number, z: number, strength = 1): void {
  IMPACTS.add(x, z, GU.uTime.value, strength);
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
// hidden until the first decal (warmUp still compiles it), then drawn only up to the highest slot used
decalMesh.visible = false;
scene.add(decalMesh);
{
  const m = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < DECAL_MAX; i++) decalMesh.setMatrixAt(i, m);
}
let decalI = 0;
export function fxDecal(x: number, z: number, s: number): void {
  const i = decalI++ % DECAL_MAX;
  decalMesh.count = Math.min(decalI, DECAL_MAX);
  decalMesh.visible = true;
  _dummy.position.set(x, 0.03, z);
  _dummy.rotation.set(0, R() * TAU, 0);
  _dummy.scale.set(s, 1, s * (0.8 + R() * 0.4));
  _dummy.updateMatrix();
  decalMesh.setMatrixAt(i, _dummy.matrix);
  decalMesh.instanceMatrix.needsUpdate = true;
  (decalBorn.array as Float32Array)[i] = GU.uTime.value;
  decalBorn.needsUpdate = true;
}

export function stepFx(dt: number): void {
  stepParticles(dt);
  hotRings.step(dt);
  dustRings.step(dt);
  for (const L of flashLights) L.intensity *= Math.exp(-dt * 6);
  debris.step(dt);
  stepFlames();
}
