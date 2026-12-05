// Slam and footstep effects: dust / sparks / embers / breath pools, shock rings, flash light, rock debris.
import { clamp, TAU } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { Debris, emit, makePoints, motion, type Points, shockMat, stepPoints } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { shake } from './cam.ts';
import { BREATH_PUFFS, DEBRIS, MOTION, POOLS, ROAR_SHAKE, SHOCKS, SLAM, STEP } from './data/fx.ts';
import { M } from './mats.ts';
import { Snd } from './sound.ts';
import { camera, scene } from './stage.ts';
import { GU, IMPACTS } from './uniforms.ts';

type PoolName = keyof typeof POOLS;
const pool = (k: PoolName): Points => {
  const c = POOLS[k].color;
  const ps = makePoints(POOLS[k].n, new THREE.Color(c[0], c[1], c[2]), POOLS[k].blending);
  scene.add(ps.sprite);
  return ps;
};
export const FX = { dust: pool('dust'), sparks: pool('sparks'), embers: pool('embers'), breath: pool('breath') };
const MOT = {
  dust: motion(MOTION.dust),
  sparks: motion(MOTION.sparks),
  embers: motion(MOTION.embers),
  breath: motion(MOTION.breath),
};

const shocks = SHOCKS.map((s) => {
  const { mat, uT } = shockMat(new THREE.Color(...s.color), s.blending, s.inner);
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 128).rotateX(-Math.PI / 2), mat);
  m.visible = false;
  m.renderOrder = 2;
  scene.add(m);
  return { m, uT, t: 1, def: s };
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
  for (const s of shocks) {
    s.t = 0;
    s.m.position.set(p.x, s.def.y, p.z);
    s.m.visible = true;
  }
  for (let i = 0; i < SLAM.dust; i++) {
    const a = r() * TAU;
    const sp = 2 + r() * 7;
    const d = r() * 1.5;
    const x = p.x + Math.cos(a) * d;
    const z = p.z + Math.sin(a) * d;
    emit(
      FX.dust,
      x,
      0.15 + r() * 0.4,
      z,
      Math.cos(a) * sp,
      0.5 + r() * 3,
      Math.sin(a) * sp,
      1.8 + r() * 1.8,
      1.2 + r() * 1.6,
    );
  }
  for (let i = 0; i < SLAM.sparks; i++) {
    const a = r() * TAU;
    const sp = 3 + r() * 9;
    emit(FX.sparks, p.x, 0.2, p.z, Math.cos(a) * sp, 3 + r() * 8, Math.sin(a) * sp, 0.6 + r() * 0.9, 0.06 + r() * 0.08);
  }
  debris.burst(p.x, 0.2, p.z, SLAM.debris, DEBRIS.speed, DEBRIS.s0, DEBRIS.s1, DEBRIS.life);
  flash.position.set(p.x, 0.9, p.z);
  flash.intensity = SLAM.light;
  shake(SLAM.shake);
  Snd.slam();
}

/** Dust puff, camera shake (stronger when close) and thud for one boss footstep. */
export function footstep(p: THREE.Vector3): void {
  for (let i = 0; i < STEP.dust; i++) {
    const a = r() * TAU;
    const sp = 0.6 + r() * 1.6;
    emit(FX.dust, p.x, 0.08, p.z, Math.cos(a) * sp, 0.25 + r() * 0.6, Math.sin(a) * sp, 1.2 + r(), 0.5 + r() * 0.6);
  }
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
  for (const k of ['dust', 'sparks', 'embers', 'breath'] as const) stepPoints(FX[k], dt, MOT[k], t);
  for (const s of shocks) {
    if (!s.m.visible) continue;
    s.t += dt / s.def.life;
    const e = 1 - (1 - Math.min(1, s.t)) ** 3;
    s.m.scale.setScalar(s.def.scale * e + 0.3);
    s.uT.value = Math.min(1, s.t);
    if (s.t >= 1) s.m.visible = false;
  }
  flash.intensity *= Math.exp(-dt * SLAM.lightDecay);
  debris.step(dt);
}
