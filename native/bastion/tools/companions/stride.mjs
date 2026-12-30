// Where each paw is through a cycle. The ground takes a paw at rest and gives it back at the speed of the body.
import { shapes } from './forms.mjs';
import { smooth, TAU } from './skeleton.mjs';

// Fraction on the ground, paw lift, phases for left/right hind then left/right fore, height at each sole.
export const gaits = {
  charger: [0.313, 0.118, [0, 0.123, 0.463, 0.593], [0, 0.002, 0.004, 0.004]],
  rhino: [0.392, 0.076, [0, 0.118, 0.476, 0.597], [0, 0, 0, 0]],
  elephant: [0.657, 0.043, [0, 0.5, 0.754, 0.254], [0, 0, 0, 0]],
  panther: [0.292, 0.113, [0, 0.097, 0.454, 0.537], [0.003, 0.007, 0.005, 0]],
  tiger: [0.326, 0.104, [0, 0.106, 0.468, 0.564], [0.001, 0.001, 0.002, 0.001]],
  fox: [0.337, 0.096, [0, 0.124, 0.471, 0.586], [0, 0.003, 0.003, 0.001]],
};
/** How far the toes trail while a paw comes forward: hind, fore. */
const flick = { charger: [0.62, 1.12], rhino: [0.42, 0.6], elephant: [0.2, 0.34] };

/** Offset of paw `i` from its rest place at time `t` of the gait: forward, up, and pitch with the toes down. */
export function tread(key, i, t) {
  const [plant, height, phases] = gaits[key];
  const u = (t + phases[i]) % 1;
  const v = Math.max(0, (u - plant) / (1 - plant));
  const lift = Math.sin(Math.PI * v) ** 2;
  const fore = i > 1;
  // It trails behind for a moment, folds, swings past its landing and comes back to meet the ground.
  const z = shapes[key][6] * (plant * 0.5 - u + smooth(0, 1, v) - 0.045 * lift * Math.sin(TAU * v));
  const y = lift * height * (1 + 0.18 * Math.cos(Math.PI * v)) * (fore ? 1.12 : 1);
  const pitch = (flick[key] ?? [0.7, 0.92])[Number(fore)] * lift * (0.35 + Math.sin(TAU * v + 0.35));
  return [z, y, pitch];
}

/** Middle of the hind and of the fore support in the cycle, for a trunk that rides on them. */
export function supports(key) {
  const [plant, , p] = gaits[key];
  const middle = (a, b) => (((plant - a - b) / 2) % 1) + (a + b > plant ? 1 : 0);
  return [middle(p[0], p[1]), middle(p[2], p[3])];
}
