// What the court's walkers share: a loaded gait from a few numbers, and breathing.
import { tread } from '../duty/biped.mjs';
import { plus, TAU, wave } from '../duty/keys.mjs';

/** Legs, hips and trunk of a walk at phase `u`, on top of `rest`. `gait`: stride, duty, lift, land, push (biped.mjs),
 *  `sink` how low the hips ride, `drop` the weight falling onto a foot, `sway` sideways, `turn` of the hips and
 *  `toes` out. */
export function gait(rest, u, g) {
  const R = tread(u, g);
  const L = tread(u + 0.5, g);
  const s = Math.sin(u * TAU);
  const c = Math.cos(u * TAU);
  const v = (u * 2) % 1;
  const fall = Math.exp(-(((v - 0.14) / 0.11) ** 2));
  return {
    ...rest,
    hip: [
      0.02 * Math.sin(u * TAU * 2),
      g.sink - g.drop * fall + g.drop * 0.35 * Math.sin((v - 0.3) * TAU),
      g.sway * Math.sin(u * TAU - 0.2),
    ],
    hips: [g.lean + 1.5 * fall, g.turn * c, -g.sway * 50 * s],
    waist: [g.lean / 2, -g.turn * 0.6 * c, g.sway * 35 * s],
    chest: [rest.chest[0] + g.lean + 3 * fall, rest.chest[1] - g.turn * Math.cos(u * TAU - 0.3), g.sway * 30 * s],
    head: [rest.head[0] - g.lean, rest.head[1] + g.turn * 0.5 * c, 0],
    footR: [R[0], R[1], g.wide, R[2], g.toes],
    footL: [L[0], L[1], g.wide, L[2], g.toes],
  };
}
export const breathe = (key, t, loop, much = 1) =>
  plus(key, {
    chest: [-1.4 * much * wave(t, loop), 0, 0],
    hip: [0, 0.006 * much * wave(t, loop, -0.1), 0],
    clavR: [1.3 * much * wave(t, loop, -0.06), 0],
    clavL: [1.3 * much * wave(t, loop, -0.06), 0],
  });
