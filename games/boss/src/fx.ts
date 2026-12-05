// Slam and footstep effects: dust / sparks / embers / breath pools, shock rings, flash light, rock debris.
import { clamp } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { burst, Debris, emit, pointPools, ShockRings } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { shake } from './cam.ts';
import { BREATH_PUFFS, BURSTS, DEBRIS, POOLS, ROAR_SHAKE, SHOCKS, SLAM, STEP } from './data/fx.ts';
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
const flash = new THREE.PointLight(0xff7a30, 0, 16, 2);
scene.add(flash);

const r = Math.random;
const debris = new Debris(blobGeo(lumpy(1, 0.7, 0.9, 0.4, 2), 12, 8), M.rock, DEBRIS.n, r, DEBRIS.grav);
debris.mesh.receiveShadow = true;
scene.add(debris.mesh);

/** Two-handed slam landing at `p` (ground level). */
export function impact(p: THREE.Vector3): void {
  IMPACTS.add(p.x, p.z, GU.uTime.value);
  for (const { def, rings } of shocks) rings.fire(p.x, def.y, p.z, def.scale, def.life);
  burst(FX.dust, p.x, 0.15, p.z, SLAM.dust, BURSTS.slamDust);
  burst(FX.sparks, p.x, 0.2, p.z, SLAM.sparks, BURSTS.slamSparks);
  debris.burst(p.x, 0.2, p.z, SLAM.debris, DEBRIS.speed, DEBRIS.s0, DEBRIS.s1, DEBRIS.life);
  flash.position.set(p.x, 0.9, p.z);
  flash.intensity = SLAM.light;
  shake(SLAM.shake);
  Snd.slam();
}

/** Dust puff, camera shake (stronger when close) and thud for one boss footstep. */
export function footstep(p: THREE.Vector3): void {
  burst(FX.dust, p.x, 0.08, p.z, STEP.dust, BURSTS.stepDust);
  shake(STEP.shake * clamp(14 / camera.position.distanceTo(p), 0.3, 1.2));
  Snd.thump(STEP.sound);
}

/** Glowing breath blown from the mouth along `fwd` while roaring. */
export function breath(p: THREE.Vector3, fwd: THREE.Vector3): void {
  shake(ROAR_SHAKE);
  for (let i = 0; i < BREATH_PUFFS; i++) {
    const sp = 5 + r() * 4;
    const vx = fwd.x * sp + (r() - 0.5) * 2.2;
    const vy = fwd.y * sp + (r() - 0.3) * 1.6;
    const vz = fwd.z * sp + (r() - 0.5) * 2.2;
    emit(FX.breath, p.x, p.y, p.z, vx, vy, vz, 0.9 + r() * 0.6, 0.25 + r() * 0.3);
  }
}

/** Per frame: particles, rings, flash and debris. */
export function stepFx(dt: number, t: number): void {
  particles.step(dt, t);
  for (const s of shocks) s.rings.step(dt);
  flash.intensity *= Math.exp(-dt * SLAM.lightDecay);
  debris.step(dt);
}
