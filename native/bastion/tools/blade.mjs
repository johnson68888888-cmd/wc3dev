// The spinning slash uses the same hilt throughout the turn. Both hands close on the
// wrapped leather, above the pommel. Aim from the moving shoulders so the torso still leads.
import { readFileSync as read } from 'node:fs';
import * as T from 'three';
import { twist, world } from './legs.mjs';
import { fitted, place } from './limbs.mjs';
import { elbow } from './ram-motion.mjs';

const spec = JSON.parse(read('native/bastion/data/bake/rigs.json')).find((r) => r.name === 'blademaster').props[0];
const v = (...a) => new T.Vector3(...a);
const q = () => new T.Quaternion();
const delta = (a, b) => b.clone().sub(a);

function frame(axis, palm) {
  const up = axis.clone().normalize();
  const right = up.clone().cross(palm).normalize();
  return q().setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, right.clone().cross(up)));
}

function arm(m, side) {
  const bones = ['upperarm_', 'forearm_', 'hand_'].map((key) => m.scene.getObjectByName(key + side));
  const mirror = v(side === 'l' ? -1 : 1, 1, 1);
  const grip = v(...spec.pos).multiply(mirror);
  const socket = frame(v(...spec.up).multiply(mirror), grip).invert();
  return { bones, grip, socket };
}

function catchSword({ bones, grip, socket }, at, axis, knuckles, pole) {
  const [arm, fore, hand] = bones;
  const [a, b, c] = bones.map(world);
  const turn = frame(axis, knuckles).multiply(socket);
  const target = at.clone().sub(grip.clone().applyQuaternion(turn));
  const u = a.distanceTo(b);
  const l = b.distanceTo(c);
  const error = () =>
    delta(a, target)
      .clampLength(0, u + l - 0.0001)
      .sub(delta(a, target));
  function bend() {
    const bent = elbow(a, target, pole, u, l);
    twist(arm, q().setFromUnitVectors(delta(a, b).normalize(), delta(a, bent).normalize()));
    twist(fore, q().setFromUnitVectors(delta(bent, world(hand)).normalize(), delta(bent, target).normalize()));
    place(hand, turn);
  }
  return { target, error, bend };
}

function hold(right, left, i) {
  const phase = ((i - 100) * 2 * Math.PI) / 19;
  const a = Math.sin(phase);
  const b = Math.cos(phase);
  const centre = world(right.bones[0]).lerp(world(left.bones[0]), 0.5);
  const hilt = centre.add(v(-0.18 + 0.013 * b, -0.049 + 0.076 * a, 0.404 + 0.014 * b));
  const axis = v(-0.91 - 0.05 * a, -0.021 + 0.05 * a + 0.017 * b, 0.348 - 0.088 * a).normalize();
  const leading = catchSword(right, hilt, axis, v(0.29, 0.28 + 0.13 * b, 0.87), v(-0.75, -1, 0.7));
  const lower = hilt.clone().addScaledVector(axis, -0.163);
  const trailing = catchSword(left, lower, axis.clone().multiplyScalar(1), v(-0.22, 0.95, 0.65), v(0.2, -1, 0.05));
  for (let j = 0; j < 6; j++) {
    for (const hand of [leading, trailing]) {
      const shift = hand.error();
      leading.target.add(shift);
      trailing.target.add(shift);
    }
  }
  leading.bend();
  trailing.bend();
}

export function spin(m, cb) {
  const right = arm(m, 'r');
  const left = arm(m, 'l');
  const run = fitted('blademaster', m, [...right.bones, ...left.bones]);
  return (i) => (i < 100 || i >= 120 ? cb(i) : run(() => hold(right, left, i), cb, i));
}
