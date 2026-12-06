// One-shot effects: shock rings, impact flashes, flying debris, ground cracks, blood decals; stepFx drives them.
import { TAU } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { Debris, DUST_RING, HOT_RING, ShockRings, setInstance, uploadItem } from '@wc3dev/render';
import { attribute, smoothstep, texture, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { TX } from './bake.ts';
import { IMPACT } from './data/fx.ts';
import { stepFlames } from './flames.ts';
import { M } from './materials.ts';
import { R, stepParticles } from './particles.ts';
import { scene } from './render.ts';
import { GU, IMPACTS } from './uniforms.ts';

const { hot: HOT, dust: DUST, flash: FLASH, debris: DEBRIS, decal: DECAL } = IMPACT;
const hotRings = new ShockRings(IMPACT.rings, HOT_RING);
const dustRings = new ShockRings(IMPACT.rings, DUST_RING);
scene.add(hotRings.group, dustRings.group);
/** Dust ring (and a hot inner ring unless `hot` is false). */
export function fxShock(x: number, z: number, size: number, hot = true): void {
  if (hot) hotRings.fire(x, HOT.y, z, size, HOT.life);
  dustRings.fire(x, DUST.y, z, size * DUST.scale, DUST.life);
}

const flashLights = Array.from({ length: FLASH.n }, () => {
  const L = new THREE.PointLight(FLASH.color, 0, FLASH.range, 2);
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
const debris = new Debris(blobGeo(lumpy(1, 0.7, 0.9, 0.4, 2), 10, 8), M.rock, DEBRIS.max, R);
scene.add(debris.mesh);
export function fxDebris(x: number, z: number, n: number, spd = 6, size = 0.15): void {
  debris.burst(x, DEBRIS.y, z, n, spd, size * DEBRIS.s0, size * DEBRIS.s1, DEBRIS.life);
}

/** Ground cracks at (x, z): cycles through the ground shader's impact slots. */
export function fxCrack(x: number, z: number, strength = 1): void {
  IMPACTS.add(x, z, GU.uTime.value, strength);
}

const DECAL_MAX = DECAL.max;
const decalBorn = new THREE.InstancedBufferAttribute(new Float32Array(DECAL_MAX).fill(-999), 1);
/** Blood pools on the ground; fade in fast, out over a minute and a half. */
function decalMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.01 });
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  const age = GU.uTime.sub(attribute<'float'>('aBorn', 'float'));
  const fade = smoothstep(0, DECAL.fadeIn, age).mul(smoothstep(...DECAL.fadeOut, age).oneMinus());
  const t = texture(TX.blood.alb, uv());
  m.colorNode = vec4(t.rgb.mul(t.rgb).mul(DECAL.dark), smoothstep(0.3, 0.6, t.a).mul(fade).mul(DECAL.alpha));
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
  const [a0, a1] = DECAL.aspect;
  setInstance(decalMesh, i, x, DECAL.y, z, R() * TAU, s, 1, s * (a0 + R() * (a1 - a0)));
  uploadItem(decalMesh.instanceMatrix, i);
  (decalBorn.array as Float32Array)[i] = GU.uTime.value;
  uploadItem(decalBorn, i);
}

export function stepFx(dt: number): void {
  stepParticles(dt);
  hotRings.step(dt);
  dustRings.step(dt);
  for (const L of flashLights) L.intensity *= Math.exp(-dt * FLASH.decay);
  debris.step(dt);
  stepFlames();
}
