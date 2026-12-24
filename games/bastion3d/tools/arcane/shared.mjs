// What the arcane court's motions share: a flinch, a fall, a hovering drift and a loose ankle.
import { plus, table, wave } from '../duty/keys.mjs';

/** Struck: thrown back on one foot and caught again. `much` 1 for a light body. */
export const flinch = (rest, much = 1) => {
  const m = (row) => row.map((x) => x * much);
  return table(rest, [
    [0, rest],
    [
      0.08,
      {
        hip: [rest.hip[0] - 0.08 * much, rest.hip[1] - 0.03, 0.02],
        hips: m([-5, -9, 3]),
        chest: m([-14, -18, 6]),
        head: m([14, 24, 6]),
      },
    ],
    [0.24, { chest: m([7, -10, 3]), head: m([6, 14, 2]) }],
    [0.5, rest],
  ]);
};

/** Falls to the knees and over onto the right side. */
export const collapse = (rest, more = {}) =>
  table(rest, [
    [0, rest],
    [0.16, { hip: [-0.08, -0.05, 0], chest: [-18, -10, 0], head: [-14, 10, 0] }],
    [
      0.62,
      {
        hip: [-0.05, -0.42, 0],
        hips: [6, 10, 0],
        waist: [0, 0, 0],
        chest: [22, 10, 0],
        head: [24, 0, 0],
        handR: [0.36, -0.1, 0.1],
        handL: [0.2, -0.4, 0.12],
        footR: [-0.34, 0.03, 0, -50, 6],
        footL: [-0.05, 0.02, 0, -20, 6],
      },
    ],
    [
      1,
      {
        hip: [-0.02, -0.56, 0.02],
        hips: [12, 14, 4],
        chest: [30, 12, 4],
        head: [30, 0, 6],
        footR: [-0.42, 0.06, 0, -74, 6],
        footL: [-0.38, 0.06, 0, -70, 6],
        handL: [0.3, -0.42, 0.1],
      },
    ],
    [
      1.5,
      {
        hip: [0.2, -0.84, 0.2],
        hips: [50, 20, 62],
        chest: [10, 6, 14],
        head: [10, 0, 14],
        handR: [0.45, 0.05, 0.2],
        handL: [0.4, -0.2, 0.05],
        footR: [-0.4, 0.05, 0.1, -70, 6],
        footL: [-0.3, 0.15, 0, -70, 6],
        ...more,
      },
    ],
    [1.62, { hip: [0.2, -0.88, 0.24], hips: [56, 20, 72] }],
    [2.1, { hip: [0.2, -0.88, 0.24], hips: [56, 20, 74], chest: [12, 6, 10] }],
  ]);

export const dying = (key) => ({
  name: 'Death',
  seconds: 2.1,
  loop: false,
  floor: true,
  limp: { down: 1.55, limbs: ['ArmR', 'ArmL', 'CalfR', 'CalfL'] },
  key,
});

/** Feet hanging under a body that hovers: `up` metres off the ground, one knee a little drawn in. */
/** How each form of the master leaves and how the next one comes: open to the sky, so that the seam runs over one
 *  figure and not over two. `up`: how high her hips have risen. */
export const between = (up) => ({
  hip: [0, up, 0],
  hips: [-5, 0, 0],
  waist: [-2, 0, 0],
  chest: [-20, 0, 0],
  head: [-18, 0, 0],
  handR: [0, 0.12, 0.44],
  handL: [0, 0.12, 0.44],
  poleR: [-0.5, -0.5, 0.8],
  poleL: [-0.5, -0.5, 0.8],
  wristR: [0, 0, 0],
  wristL: [0, 0, 0],
  curlR: [0.1],
  curlL: [0.1],
  ...hung(up),
});
export const hung = (up, sway = 0) => ({
  footR: [-0.05 + sway, up, -0.05, -38, 5],
  footL: [-0.16 + sway, up + 0.1, -0.05, -52, 5],
  kneeR: [0],
  kneeL: [0],
});
/** A slow bob for whoever hovers. */
export const afloat = (key, t, loop, up = 0.03) => {
  const y = up * wave(t, loop);
  const low = up * wave(t, loop, -0.08);
  return plus(key, {
    hip: [0, y, 0],
    footR: [0, low, 0, 3 * wave(t, loop, -0.12), 0],
    footL: [0, low, 0, 4 * wave(t, loop, -0.16), 0],
  });
};
