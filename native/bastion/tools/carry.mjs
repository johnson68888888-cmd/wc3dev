// Apply the secondary hand poses before sampling the cloth and the ground. In particular the
// right wrist must not swing a second bottle through the body while the first one is in flight.
import * as T from 'three';
import { sample } from '../../../experiments/godot-siege/baker.mjs';
import { twist, world } from './legs.mjs';
import { elbow } from './ram-motion.mjs';

const v = (...a) => new T.Vector3(...a);
const q = () => new T.Quaternion();
const direction = (b) => b.getWorldQuaternion(q());
const vec = (a, b) => b.clone().sub(a);
const turn = (a, b) => q().setFromUnitVectors(a.normalize(), b.normalize());
const ease = T.MathUtils.smoothstep;
const clips = ['Walk', 'Attack', 'Die', 'Idle'];

function reach(hand, place, guide) {
  const fore = hand.parent;
  const arm = fore.parent;
  const a = world(arm);
  const b = world(fore);
  const c = world(hand);
  const upper = a.distanceTo(b);
  const lower = b.distanceTo(c);
  const length = T.MathUtils.clamp(a.distanceTo(place), Math.abs(upper - lower) + 0.002, upper + lower - 0.0006);
  const grip = a.clone().add(vec(a, place).setLength(length));
  const bent = elbow(a, grip, guide ?? vec(a, b), upper, lower);
  const hold = direction(hand);
  twist(arm, turn(vec(a, b), vec(a, bent)));
  twist(fore, turn(vec(world(fore), world(hand)), vec(bent, grip)));
  twist(hand, hold.multiply(direction(hand).invert()));
}

function support({ r, l, hinge, carried, rest }, name, t) {
  const axis = hinge.matrixWorld.clone();
  const move = direction(hinge).multiply(rest.clone().invert());
  const frame = t * 19;
  const step = name === 'Walk' ? ease(frame, 6, 12) * (1 - ease(frame, 16, 19)) : 0;
  const shift = v(0.006, 0.042, 0.084).multiplyScalar(step);
  axis.setPosition(v().setFromMatrixPosition(axis).add(shift));
  const follow = (hand, x) =>
    reach(
      hand,
      world(hand)
        .add(shift)
        .add(v(x, 0.004, 0.081).applyQuaternion(move)),
    );
  follow(r, 0.019);
  follow(l, -0.026);
  // Rotating the arms brings both palms to the grips without moving the bore a second time.
  carried.matrix.copy(hinge.matrixWorld).invert().multiply(axis);
}

const throwKeys = [
  [
    [-0.32, 1.13, -0.045],
    [-0.25, 0.4, -1],
  ],
  [
    [-0.36, 1.45, -0.19],
    [-0.14, 0.93, -0.32],
  ],
  [
    [-0.29, 1.4, 0.772],
    [0.08, -0.08, 1],
  ],
  [
    [-0.114, 1.018, 1.026],
    [0.13, -0.43, 1],
  ],
  [
    [0.138, 0.701, 0.834],
    [0.38, -0.96, 0.16],
  ],
  [
    [0.26, 0.714, 0.565],
    [0.38, -1, -0.4],
  ],
];
function pitch({ r, carried, rest }, clip, t) {
  if (clip !== 'Attack') return;
  const frame = Math.round(t * 19);
  const pose = throwKeys[frame - 8];
  if (pose) {
    const [at, aim] = pose;
    const arm = direction(r).multiply(rest.clone().invert());
    reach(r, v(...at), v(-1, frame <= 10 ? 0.44 : -0.24, -0.42));
    twist(r, turn(v(-0.034, -0.163, 0.089).applyQuaternion(arm), v(...aim)));
  }
  if (frame >= 11 && frame <= 17) {
    const size = frame === 17 ? 0.76 : 0.001;
    carried.matrix.makeScale(size, size, size);
  }
}

function angleClaw(hand, x, y, z, pitch, side, yaw = 0) {
  reach(hand, world(hand).add(v(x, y, z)));
  twist(hand, q().setFromEuler(new T.Euler(pitch, yaw, side)));
}

function slash(l, r, idle, f) {
  const set = idle ? 1 : 1 - ease(f, 0, 3) + ease(f, 16, 19);
  const back = idle ? 0 : ease(f, 9.5, 13.8) * (1 - ease(f, 16, 19));
  const sweep = idle ? 0 : ease(f, 10.5, 12.6) * (1 - ease(f, 15, 17.4));
  if (set || back) angleClaw(l, 0.075 * set + 0.2 * back, 0, -0.065 * back, -0.11 * set, 0.23 * set + 0.48 * back);
  if (set || sweep)
    angleClaw(
      r,
      -0.111 * set,
      0.012 * set + 0.105 * sweep,
      0.206 * sweep,
      -0.19 * set,
      -0.37 * set + 0.52 * sweep,
      -0.61 * sweep,
    );
}

// The long blades follow the knuckles. Flare them past the knees during the stride and
// trail the free hand behind the slash until the crossing wrist has passed.
function rake({ l, r }, clip, t) {
  if (clip === 'Walk') {
    angleClaw(l, 0.14, 0.055, 0.128, -0.36, 0.28);
    angleClaw(r, -0.07, 0.05, 0.041, 0.04, -0.14);
  } else if (clip === 'Die') {
    const frames = 19 * t;
    const fall = ease(frames, 4, 6) * (1 - ease(frames, 10, 12));
    const rest = ease(frames, 12, 14) * (1 - ease(frames, 14, 16));
    if (fall || rest) angleClaw(r, -0.116 * fall, 0.025 * fall, 0, 0, -0.34 * fall - 0.144 * rest);
  } else if (clip === 'Idle' || clip === 'Attack') {
    slash(l, r, clip === 'Idle', t * 19);
  }
}

function adjust(rig, name, t) {
  if (rig.id === 'claw') return rake(rig, name, t);
  const { carried, r, id } = rig;
  carried.matrix.identity();
  if (id === 'cannon') support(rig, name, t);
  if (id === 'flask') pitch(rig, name, t);
  if (id === 'scepter' && name === 'Die') {
    const out = ease(t, 0.08, 0.36);
    reach(r, world(r).addScaledVector(v(-0.128, 0.02, 0.124), out));
    twist(r, q().setFromEuler(new T.Euler(0.16 * out, 0.6 * out, 0.62 * out)));
  }
  carried.matrixWorldNeedsUpdate = true;
}

// A socket of its own allows the bottle to leave the hand without collapsing the surrounding sleeve.
export function secondary(m, body, id, index) {
  if (id === 'claw') {
    m.hold = { id, r: m.scene.getObjectByName('WristR'), l: m.scene.getObjectByName('WristL') };
    return index;
  }
  if (!['cannon', 'scepter', 'flask'].includes(id)) return index;
  const { bones, boneInverses } = body.skeleton;
  const hinge = bones[index];
  let rest;
  sample(m, ['Idle'], 2, (i) => {
    if (!i) rest = direction(hinge);
  });
  const carried = new T.Bone();
  carried.matrixAutoUpdate = false;
  hinge.add(carried);
  const inverses = [...boneInverses, boneInverses[index].clone()];
  body.bind(new T.Skeleton([...bones, carried], inverses), body.bindMatrix.clone());
  m.hold = { id, carried, hinge, rest, r: m.scene.getObjectByName('WristR'), l: m.scene.getObjectByName('WristL') };
  return bones.length;
}

export function dressedMotion(m, cb, order = clips) {
  if (!m.hold && !m.rest) return sample(m, order, 20, cb);
  const start = m.scene.position.clone();
  const duration = Object.fromEntries(m.animations.map((c) => [c.name, c.duration]));
  const { bones } = m.parts[0].skeleton;
  const saved = bones.map(q);
  sample(
    m,
    order,
    20,
    (i) => {
      cb(i);
      bones.forEach((b, j) => {
        b.quaternion.copy(saved[j]);
      });
    },
    (clip, time) => {
      m.scene.position.copy(start);
      m.scene.updateMatrixWorld(true);
      bones.forEach((b, j) => {
        saved[j].copy(b.quaternion);
      });
      const t = time / duration[clip];
      if (m.hold) adjust(m.hold, clip, t);
      if (clip === 'Die') m.rest?.(t);
    },
  );
}
