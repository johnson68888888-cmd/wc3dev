// Body accents shared by the captive and the live actor. Clear before sampling the next base frame.
import { holdJoint } from './front-posture.mjs';
import { bell, ease, vector } from './geometry.mjs';
import { auraPoints } from './oak-aura.mjs';
import { sideOf } from './plume.mjs';
import { phantomWings } from './wyrm-souls.mjs';

export function birthWings(a, root) {
  const fw = vector(Math.sin(a.turn), 0, Math.cos(a.turn));
  const spread = bell(a.birth, 0.16, 0.52, 0.93, 1.41);
  phantomWings({ fw, side: sideOf(fw), P: auraPoints(a, root), solo: true }, a.birth, spread);
}

export function risePose(rig, t, effort = 0) {
  const hold = holdJoint(rig);
  const bend = (key, z, x = 0, y = 0) => {
    const bone = rig.root.getObjectByName(key);
    hold(bone);
    bone.rotateZ(z);
    bone.rotateX(x);
    bone.rotateY(y);
  };
  if (rig.id === 'F02') {
    const sit = 1 - ease((t - 0.08) / 0.51);
    const lean = bell(t, 0, 0.21, 0.26, 0.57);
    rig.root.position.y -= sit * 0.22;
    bend('Waist', -0.16 * sit - 0.24 * lean);
    bend('Head', -0.18 * sit + 0.25 * effort + 0.16 * lean);
    for (const side of ['L_', 'R_']) {
      bend(`${side}Thigh`, 1.08 * sit);
      bend(`${side}Calf`, -1.16 * sit);
      bend(`${side}Foot`, 0.08 * sit);
      bend(`${side}Upperarm`, 0.21 * sit);
    }
    bend('R_Forearm', 0.18 * sit + 0.28 * bell(t, 0.16, 0.53, 0.65, 1.12));
    bend('Apron', 0.95 * sit);
  } else if (rig.id === 'F08') {
    const push = bell(t, 0, 0.14, 0.24, 0.59);
    const hunch = 1 - ease((t - 0.35) / 0.52);
    bend('Waist', -0.23 * hunch + 0.12 * effort);
    bend('Head', -0.16 * hunch + 0.25 * push);
    bend('R_Upperarm', 0.32 * hunch + 0.81 * push + 0.16 * effort);
    bend('L_Upperarm', 0.26 * hunch + 0.47 * push);
  } else if (rig.id === 'F06') {
    for (const j of [-1, 1, 0]) {
      const lift = bell(t, 0.13 + j * 0.06, 0.51 + j * 0.06, 0.84, 1.38);
      bend(`Neck${j}`, 0.4 * lift, 0, j * 0.18 * lift);
      bend(`Skull${j}`, 0.18 * lift);
    }
  } else if (rig.id === 'F04') {
    const spread = bell(t, 0, 0.21, 0.38, 0.93);
    for (const side of [-1, 1]) bend(`SilkArm${side}`, side * 0.42 * spread, 0, side * 0.18 * spread);
    bend('Head_0', 0.19 * spread);
  }
}
