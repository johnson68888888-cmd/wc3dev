// The six-legged larva: two tripods that carry it in turn, scythes that hook from both sides, a tail that keeps its
// balance. Lengths are metres.
import { Vector3 } from 'three';
import { keyed, Pose, turn } from '../companions/limbs.mjs';
import { crest, smooth, TAU } from '../companions/skeleton.mjs';
import { reach } from './actor.mjs';
import { LEGS } from './joints.mjs';

const vec = (p) => new Vector3(...p);
const wave = (t, late = 0, times = 1) => Math.sin(TAU * (times * t - late));
/** First and last leg of one side step with the middle one of the other. */
const FIRST = { AL: 0, CL: 0, BR: 0, AR: 0.5, CR: 0.5, BL: 0.5 };
export const SECONDS = { Idle: 3.6, Walk: 0.72, Attack: 1.2, Hurt: 0.45, Death: 1.3 };
const STEP = 0.95;
const PLANT = 0.56;

// time | up, on, pitch, yaw | scythes: out, up, turned in | tail up, aside | legs drawn in
const REST = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
const KEYS = {
  Attack: [
    [0, ...REST],
    [0.34, 0.08, -0.22, -0.2, 0.05, 0.75, 0.55, -0.35, 0.55, 0, 0],
    [0.43, 0.085, -0.23, -0.21, 0.05, 0.78, 0.58, -0.38, 0.58, 0, 0],
    [0.55, -0.08, 0.34, 0.13, -0.04, -0.12, -0.1, 0.42, -0.1, 0, 0],
    [0.66, -0.09, 0.32, 0.14, -0.04, -0.2, -0.16, 0.5, -0.15, 0, 0],
    [1, ...REST],
  ],
  Hurt: [
    [0, ...REST],
    [0.3, -0.07, -0.16, -0.09, 0.12, 0.35, 0.25, -0.1, 0.25, 0.2, 0],
    [1, ...REST],
  ],
  Death: [
    [0, ...REST],
    [0.2, 0.1, -0.1, -0.2, 0.15, 0.6, 0.5, -0.2, 0.6, 0.2, 0],
    [0.5, -0.28, -0.05, 0.05, 0.22, 0.4, 0.1, 0, 0.2, 0.3, 0.4],
    [0.8, -0.37, -0.05, 0.02, 0.25, 0.3, 0.08, 0.3, -0.18, 0.4, 0.95],
    [0.94, -0.37, -0.05, 0.02, 0.25, 0.28, 0.05, 0.32, -0.22, 0.42, 1],
    [1, -0.37, -0.05, 0.02, 0.25, 0.28, 0.05, 0.32, -0.22, 0.42, 1],
  ],
};

function trunk(clip, t) {
  if (clip === 'Idle') {
    const air = 0.5 - 0.5 * Math.cos(TAU * t);
    return [
      -0.045 + 0.05 * air,
      0.02 * wave(t),
      0.022 * wave(t, 0.1),
      0.045 * wave(t),
      0.07 * wave(t, 0.1),
      0.07 * air,
      0.08 * wave(t, 0.2),
      0.08 * wave(t, 0.15),
      0.16 * wave(t, 0.1),
      0,
    ];
  }
  if (clip === 'Walk')
    return [
      -0.04 + 0.022 * wave(t, 0.1, 2),
      0,
      0.02 * wave(t, 0.2, 2),
      0.05 * wave(t, 0.05),
      0.06 * wave(t, 0.1),
      0.08 + 0.05 * wave(t, 0.3, 2),
      0.05 * wave(t, 0.1, 2),
      0.06 * wave(t, 0.1, 2),
      -0.2 * wave(t, 0.2),
      0,
    ];
  return keyed(KEYS[clip], t);
}

/** Where a foot is: along the way, up, and drawn in under the dead. */
function tread(clip, leg, t) {
  if (clip === 'Walk') {
    const u = (t + FIRST[leg]) % 1;
    const v = Math.max(0, (u - PLANT) / (1 - PLANT));
    return [STEP * (PLANT / 2 - u + smooth(0, 1, v)), 0.2 * Math.sin(Math.PI * v) ** 1.5];
  }
  if (clip !== 'Attack' || leg[0] !== 'A') return [0, 0];
  // The two front legs reach out with the lunge and come back.
  const out = smooth(0.4, 0.55, t) * (1 - smooth(0.74, 0.95, t));
  return [0.26 * out, 0.16 * (crest(0.4, 0.47, 0.56, t) + crest(0.74, 0.84, 0.96, t))];
}

export function larva(rig, clip, t) {
  const pose = new Pose(rig);
  const [up, on, pitch, yaw, out, lift, hook, tail, aside, drawn] = trunk(clip, t);
  const roll = clip === 'Walk' ? 0.03 * wave(t, 0.1) : 0.012 * wave(t, 0.05) * (clip === 'Idle');
  pose.root(turn(pitch, yaw, roll), rig.bones.get('Base').at, [0, up, on]);
  pose.set('Chest', turn(0.3 * pitch, 0.4 * yaw));
  pose.set('Hind', turn(0.3 * tail, 0.3 * aside));
  pose.set('Neck', turn(-0.5 * pitch + 0.12 * lift, 0.5 * yaw));
  pose.set('Tail', turn(0.6 * tail, 0.7 * aside));
  pose.set('TailTip', turn(0.7 * tail, 0.8 * aside));
  for (const [s, k] of [
    ['L', 1],
    ['R', -1],
  ]) {
    // Forward along the body, a scythe opens outwards and hooks back in.
    pose.set(`Scythe${s}`, turn(-lift, k * (0.8 * out - 0.35 * hook)));
    pose.set(`Blade${s}`, turn(-0.5 * lift, k * (0.6 * out - 0.8 * hook)));
  }
  for (const [name, [hip, , tip]] of Object.entries(LEGS)) {
    const leg = name.slice(3);
    const [z, y] = tread(clip, leg, t);
    const target = vec(tip).add(new Vector3(0, y, z));
    // The dead curl their legs over the belly.
    const curled = vec(hip).multiplyScalar(1.45).setY(0.16);
    target.lerp(curled, 0.62 * smooth(0, 1, drawn));
    const flat = vec(tip).sub(vec(hip)).setY(0).normalize();
    const rest = new Vector3(0, 1, 0).addScaledVector(flat, 0.2);
    reach(pose, [name, name.replace('Leg', 'Shin'), `${name}Tip`], target, { pole: rest, rest });
  }
  return pose;
}
