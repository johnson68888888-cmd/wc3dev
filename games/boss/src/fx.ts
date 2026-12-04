// Slam and footstep effects: dust / sparks / embers / breath pools, shock rings, flash light, rock debris.
import { clamp, smooth, TAU } from '@wc3dev/core';
import { blobGeo, lumpy } from '@wc3dev/procgeo';
import { emit, makePoints, motion, type Points, shockMat, stepPoints } from '@wc3dev/render';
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

const debris = new THREE.InstancedMesh(blobGeo(lumpy(1, 0.7, 0.9, 0.4, 2), 12, 8), M.rock, DEBRIS.n);
debris.castShadow = true;
debris.receiveShadow = true;
scene.add(debris);
const V = THREE.Vector3;
const deb = Array.from({ length: DEBRIS.n }, () => ({ p: new V(), v: new V(), r: new V(), w: new V(), s: 0, life: 0 }));
const dummy = new THREE.Object3D();
/** Next debris piece to reuse (round robin over the pool). */
let debAt = 0;
const r = Math.random;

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
  throwDebris(p);
  flash.position.set(p.x, 0.9, p.z);
  flash.intensity = SLAM.light;
  shake(SLAM.shake);
  Snd.slam();
}
function throwDebris(p: THREE.Vector3): void {
  for (let i = 0; i < SLAM.debris; i++) {
    const d = deb[(debAt + i) % DEBRIS.n];
    const a = r() * TAU;
    const sp = 2 + r() * 6;
    d.p.set(p.x + Math.cos(a) * 0.6, 0.2, p.z + Math.sin(a) * 0.6);
    d.v.set(Math.cos(a) * sp, 4 + r() * 7, Math.sin(a) * sp);
    d.r.set(r() * 6, r() * 6, r() * 6);
    d.w.set(r() * 10 - 5, r() * 10 - 5, r() * 10 - 5);
    d.s = 0.05 + r() * r() * 0.22;
    d.life = 6 + r() * 2;
  }
  debAt = (debAt + SLAM.debris) % DEBRIS.n;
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
  stepDebris(dt);
}
function stepDebris(dt: number): void {
  for (let i = 0; i < DEBRIS.n; i++) {
    const d = deb[i];
    if (d.life > 0) {
      d.life -= dt;
      d.v.y -= DEBRIS.grav * dt;
      d.p.addScaledVector(d.v, dt);
      d.r.addScaledVector(d.w, dt);
      if (d.p.y < d.s * 0.5) {
        d.p.y = d.s * 0.5;
        d.v.y *= -0.3;
        d.v.x *= 0.55;
        d.v.z *= 0.55;
        d.w.multiplyScalar(0.6);
      }
      dummy.position.copy(d.p);
      dummy.rotation.set(d.r.x, d.r.y, d.r.z);
      dummy.scale.setScalar(d.s * smooth(0, 1.5, d.life));
    } else dummy.scale.setScalar(0);
    dummy.updateMatrix();
    debris.setMatrixAt(i, dummy.matrix);
  }
  debris.instanceMatrix.needsUpdate = true;
}
