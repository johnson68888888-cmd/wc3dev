// Horde combat • front-posture

import * as T from 'three/webgpu';
import { bell, vector } from './geometry.mjs';

// Keep the ground-contact tracks. Carry the weight through the upper body.
// Restore the keys before every mixer sample, including a seek or a return to the lab.
function clearAccent(rig) {
  if (!rig.accents) return;
  for (const [joint, q] of rig.accents) joint.quaternion.copy(q);
  rig.accents.clear();
}

function battleAccent(rig, index, t) {
  const { root, id } = rig;
  const hold = holdJoint(rig);
  const joint = (name) => root.getObjectByName(name);
  if (id === 'F08' && index === 2) {
    // An oversized right biceps closes on the wrist in the old backswing.
    // Limit flexion in the arm's plane. Keep the hand with the forearm.
    const load = bell(t, 0.11, 0.29, 0.39, 0.448);
    if (!load) return;
    gaolerPose(joint, hold, load);
    return;
  }
  if (index !== 1 || !['F02', 'F04', 'F06', 'F08'].includes(id)) return;
  const w = t * 2 * Math.PI;
  const roll = (key, x, y, z) => {
    const bone = joint(key);
    hold(bone);
    bone.rotateX(x);
    bone.rotateY(y);
    bone.rotateZ(z);
  };
  if (id === 'F06') {
    // Delayed head and tail motion across alternating forepaw plants.
    headSway(w, roll);
  } else if (id === 'F04') {
    // Six weight-bearing legs alternate in tripods. The raised pair trails the torso.
    for (const s of [-1, 1]) {
      roll(`SilkArm${s}`, 0, 0.043 * s * Math.sin(w), s * 0.082 * Math.sin(w - 0.53));
      roll(`2_${s === 1 ? 'Left' : 'Right'}_Limb_0`, 0.048 * s * Math.cos(w), 0.067 * Math.sin(w), 0);
    }
    roll('Head_0', 0, 0.041 * Math.sin(w - 0.41), 0.024 * Math.sin(2 * w));
  } else {
    roll('Spine02', 0.024 * Math.sin(w), 0.046 * Math.sin(w - 0.2), 0.033 * Math.cos(2 * w - 0.48));
    roll('Head', 0, -0.028 * Math.sin(w), -0.023 * Math.cos(2 * w - 0.86));
  }
}

export { battleAccent, clearAccent };

function headSway(w, roll) {
  for (const n of [-1, 0, 1]) {
    const a = w - 0.55 * n;
    roll(`Neck${n}`, 0, 0.041 * Math.sin(a), -0.059 * Math.sin(a * 2 - 0.84));
    roll(`Skull${n}`, 0, -0.022 * Math.sin(a), 0.038 * Math.sin(a * 2 - 1.54));
  }
  for (let n = 0; n < 5; n++) roll(`Tail_${n}`, 0, 0.037 * Math.sin(w - 0.68 * n), 0.015 * Math.sin(2 * w - 0.88 * n));
}

export function holdJoint(rig) {
  return (joint) => {
    rig.accents ??= new Map();
    const cache = rig.accents;
    if (!cache.has(joint)) cache.set(joint, joint.quaternion.clone());
  };
}

function gaolerPose(joint, hold, load) {
  const shoulder = joint('R_Upperarm');
  const elbow = joint('R_Forearm');
  const hand = joint('R_Hand');
  const a = shoulder.getWorldPosition(vector());
  const b = elbow.getWorldPosition(vector());
  const c = hand.getWorldPosition(vector());
  const upper = b.sub(a).normalize();
  const fore = c.sub(elbow.getWorldPosition(vector())).normalize();
  const angle = upper.angleTo(fore);
  if (angle > 1.46) {
    const parent = shoulder.getWorldQuaternion(new T.Quaternion()).invert();
    const axis = fore.cross(upper).normalize().applyQuaternion(parent);
    hold(elbow);
    elbow.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis, (angle - 1.46) * load));
  }
}
