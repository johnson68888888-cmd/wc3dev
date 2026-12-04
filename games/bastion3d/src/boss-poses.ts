// Boss poses: idle, walk cycle, attack slam and roar as keyframe tables, evaluated into a reused Pose object.
import { smooth, TAU } from '@wc3dev/core';
import { ATTACK, BASE, type Key, ROAR } from './data/boss-anim.ts';

/** Stride length of the walk cycle, m (the rig advances the phase by distance moved). */
export const B_STRIDE = 1.3;
/** Joint angles (rad), hips offset, foot targets (root space) and rage glow; see BASE. */
export type Pose = typeof BASE;
export const newPose = (): Pose => ({ ...BASE });

function kf(t: number, keys: readonly Key[]): number {
  const first = keys[0] as Key;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i++) {
    const k1 = keys[i] as Key;
    if (t > k1[0]) continue;
    const [t0, v0] = keys[i - 1] as Key;
    let u = (t - t0) / (k1[0] - t0);
    u = k1[2] === 'in' ? u * u * u : u * u * (3 - 2 * u);
    return v0 + (k1[1] - v0) * u;
  }
  return (keys[keys.length - 1] as Key)[1];
}

export function poseIdle(P: Pose, t: number): void {
  Object.assign(P, BASE);
  const b = Math.sin(t * 1.6);
  P.hipsY += 0.03 * b;
  P.spineX += 0.035 * b;
  P.jaw += 0.05 * Math.sin(t * 1.6 + 0.6);
  P.headX += 0.05 * Math.sin(t * 0.7);
  P.headY = 0.38 * Math.sin(t * 0.37) * smooth(-0.2, 0.6, Math.sin(t * 0.21));
  P.neckY = P.headY * 0.4;
  P.shLX += 0.05 * Math.sin(t * 1.6 + 0.5);
  P.shRX += 0.05 * Math.sin(t * 1.6 + 1.1);
  P.elLX += 0.06 * b;
  P.elRX += 0.06 * Math.sin(t * 1.6 + 0.7);
  P.rage = 0.08 + 0.08 * Math.max(0, Math.sin(t * 0.9));
}

/** `ph` = walk cycle phase 0..1; the right foot is half a cycle behind the left. */
export function poseWalk(P: Pose, ph: number): void {
  Object.assign(P, BASE);
  const c = Math.cos(TAU * ph);
  const s = Math.sin(TAU * ph);
  P.hipsY = 2.2 + 0.1 * (0.5 - 0.5 * Math.cos(2 * TAU * (ph - 0.05)));
  P.hipsX = 0.09 * s;
  P.hipsRz = -0.05 * s;
  P.hipsRy = -0.1 * c;
  P.spineX = 0.5 + 0.03 * Math.cos(2 * TAU * ph);
  P.spineY = 0.2 * c;
  P.spineZ = 0.035 * s;
  P.neckX = -0.35;
  P.headX = -0.15 + 0.05 * Math.cos(2 * TAU * ph);
  P.headY = -0.1 * c;
  P.neckY = -0.04 * c;
  P.shLX = -0.54 + 0.4 * c;
  P.shRX = -0.54 - 0.4 * c;
  P.elLX = -0.45 - 0.35 * Math.max(0, -c);
  P.elRX = -0.45 - 0.35 * Math.max(0, c);
  P.jaw = 0.14 + 0.06 * Math.sin(2 * TAU * ph);
  P.gripL = P.gripR = 0.5;
  P.rage = 0.15;
  P.fLz = footZ(ph % 1) + 0.05;
  P.fLy = footY(ph % 1);
  P.fLx = 0.62;
  P.fRz = footZ((ph + 0.5) % 1) + 0.05;
  P.fRy = footY((ph + 0.5) % 1);
  P.fRx = -0.62;
}
/** Planted foot slides back over the first half of its cycle, then swings forward. */
function footZ(p: number): number {
  if (p < 0.5) return B_STRIDE / 2 - B_STRIDE * (p / 0.5);
  const e = (1 - Math.cos(Math.PI * ((p - 0.5) / 0.5))) / 2;
  return -B_STRIDE / 2 + B_STRIDE * e;
}
function footY(p: number): number {
  return p < 0.5 ? 0.29 : 0.29 + 0.38 * Math.sin(Math.PI * ((p - 0.5) / 0.5));
}

export function poseAttack(P: Pose, t: number): void {
  Object.assign(P, BASE);
  const K = ATTACK;
  P.spineX = kf(t, K.spineX);
  P.hipsY = kf(t, K.hipsY);
  P.shLX = P.shRX = kf(t, K.shX);
  P.shLZ = kf(t, K.shLZ);
  P.shRZ = -P.shLZ;
  P.elLX = P.elRX = kf(t, K.elX);
  P.wrLX = P.wrRX = kf(t, K.wrX);
  P.neckX = kf(t, K.neckX);
  P.headX = kf(t, K.headX);
  P.jaw = kf(t, K.jaw);
  P.gripL = P.gripR = kf(t, K.grip);
  P.rage = kf(t, K.rage);
  P.fLx = 0.75;
  P.fLz = 0.62;
  P.fRx = -0.75;
  P.fRz = -0.45;
}

export function poseRoar(P: Pose, t: number): void {
  Object.assign(P, BASE);
  const K = ROAR;
  const j = t > 0.55 && t < 2.2 ? 1 : 0;
  P.spineX = kf(t, K.spineX) + 0.02 * Math.sin(t * 33) * j;
  P.hipsY = kf(t, K.hipsY);
  P.neckX = kf(t, K.neckX);
  P.headX = kf(t, K.headX) + 0.035 * Math.sin(t * 41) * j;
  P.headZ = 0.04 * Math.sin(t * 29) * j;
  P.shLX = P.shRX = kf(t, K.shX);
  P.shLZ = kf(t, K.shLZ);
  P.shRZ = -P.shLZ;
  P.elLX = P.elRX = kf(t, K.elX);
  P.wrLX = P.wrRX = kf(t, K.wrX);
  P.jaw = kf(t, K.jaw);
  P.gripL = P.gripR = kf(t, K.grip);
  P.rage = kf(t, K.rage);
  P.fLz = 0.35;
  P.fRz = -0.3;
  P.fLx = 0.72;
  P.fRx = -0.72;
}
