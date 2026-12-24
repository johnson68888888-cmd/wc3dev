// How the hatted witch stands and skips.
import { plus, table, wave } from '../duty/keys.mjs';
import { afloat } from './shared.mjs';

export const REST = {
  hip: [0, -0.02, 0.03],
  hips: [0, -10, -3],
  waist: [0, 2, 2],
  chest: [0, -4, 2],
  neck: [0, 0, 0],
  head: [2, 14, -4],
  clavR: [0, 0],
  clavL: [0, 0],
  handR: [0.2, -0.22, 0.2],
  handL: [0.06, -0.24, 0.24],
  poleR: [-0.7, -0.5, 0.6],
  poleL: [-0.5, -0.1, 0.9],
  wristL: [0, 40, 30],
  curlL: [0.5],
  haft: [0.04, 0.99, 0.12],
  footR: [-0.05, 0, -0.03, 0, 14],
  footL: [0.1, 0, -0.04, 0, 4],
};
export const LOOP = 5.6;
export const idle = table(
  REST,
  [
    [0, {}],
    // tosses the staff's head from side to side and looks for a victim
    [1.2, { head: [0, -18, 6], haft: [0.16, 0.96, -0.12], hip: [0, -0.03, -0.02], hips: [0, -4, 3] }],
    [2.4, { head: [4, 22, -8], haft: [0.02, 0.98, 0.2], hip: [0, -0.02, 0.04], hips: [0, -12, -4] }],
    [3.4, { handL: [0.3, 0.06, 0.02], wristL: [0, 0, 40], curlL: [0], head: [-4, -8, 8], poleL: [-0.2, -0.8, 0.6] }],
    [4.4, { handL: [0.26, 0.02, 0.1], wristL: [0, 0, -10], curlL: [0.3], head: [2, 10, -4] }],
  ],
  LOOP,
);
export const flitLoop = 2.2;
/** What she covers in one breath of it, at her own pace. */
export const STRIDE = 3.85;
const UP = 0.11;
/** A hand's breadth over the grass: one toe trailing, the other knee drawn up, the staff held back out of the wind. */
const FLIT = {
  hip: [0, UP, 0],
  hips: [7, 0, 0],
  waist: [1, 0, 0],
  chest: [-2, 0, 0],
  head: [-5, 0, 0],
  handR: [0.02, -0.3, 0.32],
  haft: [0.3, 0.94, 0.14],
  handL: [-0.08, -0.32, 0.34],
  wristL: [0, 10, 30],
  curlL: [0.15],
  poleL: [-0.8, -0.3, 0.5],
  footR: [-0.12, UP + 0.02, -0.04, -36, 5],
  footL: [-0.24, UP + 0.17, -0.04, -58, 5],
};
/** She leans from one side to the other as she goes, slowly, and never all at once. */
export const flit = (t) =>
  plus(afloat({ ...REST, ...FLIT }, t, flitLoop, 0.02), {
    hips: [1 * wave(t, flitLoop, 0.1), 0, 2.4 * wave(t, flitLoop, 0.25)],
    chest: [0, 0, -1.4 * wave(t, flitLoop, 0.2)],
    head: [0, 0, -1 * wave(t, flitLoop, 0.2)],
    handL: [0.02 * wave(t, flitLoop, 0.3), 0.03 * wave(t, flitLoop, 0.1), 0],
  });
