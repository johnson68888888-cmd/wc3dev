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
export function shapeClips(clips: THREE.AnimationClip[], key: ActorKey): void {
  for (const clip of clips) if (clip.name === 'Idle' || clip.name === 'Attack') shapeClip(clip, key);
}
function shapeClip(clip: THREE.AnimationClip, key: ActorKey): void {
  const q = new THREE.Quaternion();
  const delta = new THREE.Quaternion();
  const e = new THREE.Euler();

  const hit = key === 'king' ? BOSS_DEF.impactAt / BOSS_DEF.attackDur : GLB_HEROES[key].attack.hit / clip.duration;
  for (const track of clip.tracks) {
    const [bone, property] = track.name.split('.');
    if (property !== 'quaternion' || !['head', 'spine', 'chest'].includes(bone)) continue;
    for (const [i, t] of track.times.entries()) {
      const phase = t / clip.duration;
      if (clip.name === 'Idle') idle(e, key, bone, phase);
      else strike(e, key, bone, phase, hit);
      q.fromArray(track.values, i * 4)
        .multiply(delta.setFromEuler(e))
        .normalize()
        .toArray(track.values, i * 4);
    }
  }
}
