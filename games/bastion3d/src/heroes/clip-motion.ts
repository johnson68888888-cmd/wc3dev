// Shape the original Idle and Attack rotations at load, before the rig is split into upper and lower tracks.
import { TAU } from '@wc3dev/core';
import * as THREE from 'three/webgpu';
import { GLB_HEROES, type PropSocket } from '../data/hero-glb.ts';
import { type ActorKey, MOCAP } from '../data/motion/mocap.ts';
import { BOSS_DEF } from '../data/zombies.ts';

/** Mounts a prop on its rig bone using an orthonormal basis (+Y up, +Z front, +X right = up × front). */
export function mountProp(obj: THREE.Object3D, s: PropSocket): THREE.Group {
  const up = new THREE.Vector3(...s.up).normalize();
  const front = new THREE.Vector3(...s.front).normalize();
  const right = new THREE.Vector3().crossVectors(up, front).normalize();
  front.crossVectors(right, up).normalize();
  const g = new THREE.Group();
  g.position.set(...s.pos);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, front));
  g.scale.setScalar(s.scale);
  g.add(obj);
  return g;
}

const smooth = (x: number): number => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
function idle(e: THREE.Euler, key: ActorKey, bone: string, phase: number): void {
  const m = MOCAP[key];
  const a = phase * TAU;
  const breathe = Math.sin(a * m.cycles);
  const scan = Math.sin(a + 0.68 * Math.sin(2 * a));
  const lead = Math.sin(a - 0.6);
  if (bone === 'head') {
    const listen = key === 'ghoul' ? Math.tanh(3 * Math.sin(3 * a)) : scan;
    e.set(m.pitch - 0.53 * m.breath * breathe, m.scan * listen, m.tilt * Math.sin(a + 0.8));
  } else if (bone === 'chest') e.set(m.breath * breathe, m.turn * lead, m.tilt * 0.32 * Math.sin(a - 0.45));
  else e.set(-0.23 * m.breath * Math.cos(a * m.cycles), m.turn * 0.42 * lead, 0);
}
function strike(e: THREE.Euler, key: ActorKey, bone: string, u: number, hit: number): void {
  const m = MOCAP[key];
  const pull = smooth(u / (hit * 0.65)) * (1 - smooth((u - hit * 0.65) / (hit * 0.35)));
  const contact = smooth((u - hit * 0.69) / (hit * 0.31)) * (1 - smooth((u - hit - m.hold) / (1 - hit - m.hold)));
  const finish = smooth((u - hit) / m.hold) * (1 - smooth((u - hit - m.hold) / (1 - hit - m.hold)));
  const turn = m.coil * (pull - 0.45 * finish);
  const pitch = m.drive * (contact - 0.7 * pull);
  if (bone === 'head')
    e.set(m.pitch * 0.56 * Math.sin(u * Math.PI) - pitch * 0.56, -turn * 0.83, -m.roll * finish * 0.44);
  else if (bone === 'chest') e.set(pitch * 0.7, turn * 0.66, m.roll * contact);
  else e.set(pitch * 0.3, turn * 0.34, m.roll * finish * 0.33);
}
// Offset each side independently. Keep the supporting arm quiet on the watchman's draw.
const gesture: Record<ActorKey, readonly [number, number, number, number]> = {
  // left and right shoulder travel, wrist roll, finger curl
  hero: [0.016, 0.07, 0.026, 0.074],
  iron: [0.054, 0.088, -0.047, 0.032],
  blademaster: [0.116, 0.075, 0.085, 0.052],
  lichking: [0.082, 0.046, -0.034, 0.029],
  ghoul: [0.175, 0.139, 0.158, 0.23],
  king: [0.098, 0.146, -0.088, 0.133],
};
const torso = ['head', 'spine', 'chest'];
const arm = /Shoulder|^hand_[lr]$|^forearm_[lr]$|Hand(Index|Middle|Pinky|Ring|Thumb)[123]$/;
function gestureAt(e: THREE.Euler, key: ActorKey, bone: string, t: number, hit: number, rest: boolean): void {
  const sign = bone.endsWith('_l') || bone.includes('Left') ? 1 : -1;
  const lag = bone.includes('Hand') ? 0.052 : bone.startsWith('hand') ? 0.035 : 0;
  const a = TAU * (t - lag);
  const inhale = Math.sin(a * MOCAP[key].cycles - 0.27 * sign);
  const up = hit * 0.63 + lag;
  const peak = hit + lag;
  const draw = smooth(t / up) * (1 - smooth((t - up) / (peak - up)));
  const follow = smooth((t - up) / (peak - up)) * (1 - smooth((t - peak) / (1 - peak)));
  const k = rest ? 0.37 * inhale + 0.22 * Math.sin(a + sign) : follow - draw * 0.72;
  accent(e, key, bone, k, sign);
}
function accent(e: THREE.Euler, key: ActorKey, bone: string, k: number, sign: number): void {
  const [l, r, roll, curl] = gesture[key];
  if (bone.includes('Shoulder')) e.set(0, k * (sign > 0 ? l : r) * sign, -k * 0.024);
  else if (bone.includes('Hand')) e.set(0, 0, curl * k * sign * (bone.includes('Thumb') ? -0.48 : 1));
  else if (bone.startsWith('forearm')) e.set(-k * (sign > 0 ? l : r) * 0.57, 0, 0);
  else e.set(roll * k * 0.44, 0, sign * roll * k);
}
export function shapeClips(clips: THREE.AnimationClip[], key: ActorKey): void {
  for (const clip of clips)
    if (clip.name === 'Idle' || (clip.name === 'Attack' && key !== 'king')) shapeClip(clip, key);
}
/** Shared by the skill rig and the review stage. Brighten only the painted runes around contact. */
export function heroFlare(time: number, hit: number): number {
  const offset = time - hit;
  const x = offset / (offset < 0 ? 0.21 : 0.34);
  return Math.max(0, 1 - x * x) ** 2;
}
/** Keep edge reflections on worn plates without losing their diffuse colour at night. */
export function finishHeroSurface(m: THREE.MeshStandardMaterial): void {
  m.side = THREE.DoubleSide;
  m.metalness *= 0.86;
  m.roughness *= 0.91;
  m.envMapIntensity = 1.23;
  if (m.map) m.map.anisotropy = 4;
}
function authored(key: ActorKey, clip: string, bone: string): boolean {
  return !torso.includes(bone) && (!arm.test(bone) || key === 'blademaster' || (key === 'lichking' && clip === 'Idle'));
}
function shapeClip(clip: THREE.AnimationClip, key: ActorKey): void {
  const q = new THREE.Quaternion();
  const delta = new THREE.Quaternion();
  const e = new THREE.Euler();

  const hit = key === 'king' ? BOSS_DEF.impactAt / BOSS_DEF.attackDur : GLB_HEROES[key].attack.hit / clip.duration;
  for (const track of clip.tracks) {
    const [bone, property] = track.name.split('.');
    if (property !== 'quaternion' || authored(key, clip.name, bone)) continue;
    for (const [i, t] of track.times.entries()) {
      const phase = t / clip.duration;
      if (!torso.includes(bone)) gestureAt(e, key, bone, phase, hit, clip.name === 'Idle');
      else if (clip.name === 'Idle') idle(e, key, bone, phase);
      else strike(e, key, bone, phase, hit);
      q.fromArray(track.values, i * 4)
        .multiply(delta.setFromEuler(e))
        .normalize()
        .toArray(track.values, i * 4);
    }
  }
}
