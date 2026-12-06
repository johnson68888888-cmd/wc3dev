// Slam and footstep effects: dust / sparks / embers / breath pools, shock rings, flash light, rock debris.
import { clamp } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { burst, Debris, jet, pointPools, ShockRings } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { shake } from './cam.ts';
import { BREATH_JET, BREATH_PUFFS, BURSTS, DEBRIS, POOLS, ROAR_SHAKE, SHOCKS, SLAM, STEP } from './data/fx.ts';
import { M } from './mats.ts';
import { Snd } from './sound.ts';
import { camera, scene } from './stage.ts';
import { GU, IMPACTS } from './uniforms.ts';

const particles = pointPools(POOLS);
scene.add(particles.group);
export const FX = particles.pools;

const shocks = SHOCKS.map((s) => {
  const rings = new ShockRings(1, new THREE.Color(...s.color), s.blending, s.inner, 128);
  scene.add(rings.group);
  return { def: s, rings };
});
const flash = new THREE.PointLight(SLAM.lightColor, 0, SLAM.lightRange, 2);
scene.add(flash);

const r = Math.random;
const debris = new Debris(blobGeo(lumpy(1, 0.7, 0.9, 0.4, 2), 12, 8), M.rock, DEBRIS.n, r, DEBRIS.grav);
debris.mesh.receiveShadow = true;
scene.add(debris.mesh);

/** Two-handed slam landing at `p` (ground level). */
export function impact(p: THREE.Vector3): void {
  IMPACTS.add(p.x, p.z, GU.uTime.value);
  for (const { def, rings } of shocks) rings.fire(p.x, def.y, p.z, def.scale, def.life);
  burst(FX.dust, p.x, SLAM.dustY, p.z, SLAM.dust, BURSTS.slamDust);
  burst(FX.sparks, p.x, SLAM.sparksY, p.z, SLAM.sparks, BURSTS.slamSparks);
  debris.burst(p.x, SLAM.sparksY, p.z, SLAM.debris, DEBRIS.speed, DEBRIS.s0, DEBRIS.s1, DEBRIS.life);
  flash.position.set(p.x, SLAM.lightY, p.z);
  flash.intensity = SLAM.light;
  shake(SLAM.shake);
  Snd.slam();
}

/** Dust puff, camera shake (stronger when close) and thud for one boss footstep. */
export function footstep(p: THREE.Vector3): void {
  burst(FX.dust, p.x, STEP.dustY, p.z, STEP.dust, BURSTS.stepDust);
  shake(STEP.shake * clamp(STEP.near / camera.position.distanceTo(p), STEP.shakeMin, STEP.shakeMax));
  Snd.thump(STEP.sound);
}

/** Glowing breath blown from the mouth along `fwd` while roaring. */
export function breath(p: THREE.Vector3, fwd: THREE.Vector3): void {
  shake(ROAR_SHAKE);
  jet(FX.breath, p.x, p.y, p.z, fwd.x, fwd.y, fwd.z, BREATH_PUFFS, BREATH_JET);
}

/** Per frame: particles, rings, flash and debris. */
export function stepFx(dt: number, t: number): void {
  particles.step(dt, t);
  for (const s of shocks) s.rings.step(dt);
  flash.intensity *= Math.exp(-dt * SLAM.lightDecay);
  debris.step(dt);
}
