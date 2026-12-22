// How each helper stands at rest: the pose every other key is written against.

export const smithRest = {
  hip: [0, -0.045, 0.012],
  hips: [4, 0, 2],
  waist: [7, 0, -1],
  chest: [15, 3, -3],
  neck: [-6, -2, 1],
  head: [-9, 0, 3],
  clavR: [9, 4],
  clavL: [-3, 6],
  handR: [0.2, -0.37, 0.1],
  handL: [0.14, -0.5, 0.05],
  haft: [0.78, 0.32, 0.42],
  curlL: [0.45],
  footR: [-0.07, 0, 0.0, 0, 4],
  footL: [0.07, 0, 0.0, 0, 0],
};

/** At rest the axe stands beside him, blade up, haft close to the shoulder guard. */
export const wardenRest = {
  hip: [0, -0.05, 0.015],
  hips: [0, 4, 0],
  waist: [-1, 0, 0],
  chest: [-3, 2, 0],
  neck: [2, -2, 0],
  head: [4, -4, 0],
  clavR: [0, 2],
  clavL: [0, 2],
  handR: [0.4, -0.62, 0.42],
  handL: [0.08, -0.82, 0.26],
  poleR: [-0.7, -0.35, 0.7],
  poleL: [-0.6, -0.2, 0.8],
  haft: [0.2, 0.95, 0.3],
  curlL: [0.75],
  footR: [-0.1, 0, 0.03, 0, 8],
  footL: [0.1, 0, 0.03, 0, 2],
};

/** The art looks to its left; at rest he looks ahead, nose low. */
export const haulerRest = {
  hip: [0, -0.05, 0],
  hips: [0, 0, 0],
  spine: [0, 0, 0],
  chest: [2, -2, 0],
  neck: [4, -9, 2],
  head: [-6, -13, 4],
  jaw: [0, 0, 0],
  foreR: [-0.05, 0, 0, 0, 0],
  foreL: [0.06, 0, 0, 0, 0],
  hindR: [0.05, 0, 0, 0, 0],
  hindL: [-0.05, 0, 0, 0, 0],
};

/** Belly low, elbows high, the eye level. */
export const scoutRest = {
  hip: [-0.02, -0.15, 0],
  hips: [2, 0, 0],
  spine: [-5, 0, 0],
  chest: [6, 0, 0],
  neck: [-4, 0, 0],
  head: [2, 0, 0],
  tail: [-8, 0, 0],
  earR: [6, 0, 0],
  earL: [6, 0, 0],
  foreR: [-0.06, 0, 0.02, 0, 0],
  foreL: [0.08, 0, 0.02, 0, 0],
  hindR: [0.1, 0, 0.02, 0, 0],
  hindL: [-0.06, 0, 0.02, 0, 0],
};
