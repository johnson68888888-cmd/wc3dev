// Measurements in metres on the uniformly scaled study meshes, including their ground offset.
export const BASINS = {
  well: { centre: [-0.04, -0.155], height: 0.88, radius: 0.98, wavelength: 0.184, rate: 1.72, slope: 0.102 },
  altar: { centre: [-0.068, 0.213], height: 0.446, radius: 0.387, wavelength: 0.131, rate: 0.68, slope: 0.062 },
  pool: { centre: [-0.31, 0.06], height: 1.015, radius: 1.27, wavelength: 0.427, rate: 0.54, slope: 0.146 },
  shrine: { centre: [0.035, 0.17], height: 1.083, radius: 1.34, wavelength: 0.245, rate: 1.46, slope: 0.115 },
  pit: { centre: [0, 0], height: 0.088, radius: 0.89, wavelength: 0.54, rate: 0.42, slope: 0.092 },
} as const;
export type BasinKey = keyof typeof BASINS;
export const FOUNTAIN = {
  lip: 1.398,
  depth: 0.204,
  halfWidth: 0.057,
  gravity: 9.81,
  spray: 0.105,
  range: 0.185,
} as const;
export const STUDY_GEMS = {
  crystal: [-0.014, 1.56, 0.91],
  venom: [-0.207, 2.234, -0.149],
  lens: [0.142, 3.999, -0.006],
  violet: [0.72, 0.1, 1.56],
  azure: [0.045, 0.83, 2.65],
  glass: [0.19, 1.28, 1.52],
  lamp: [1.74, 0.72, 0.165],
  smoke: [0.135, 0.14, 0.16],
  /** frost tower: the floating crown's centre (it turns about this axis) and its cold light */
  crown: [0.03, 3.95, 0],
  ice: [0.22, 0.95, 2.3],
} as const;
export const SHRINE_FALL = { lip: 2.71, depth: -0.068, halfWidth: 0.109, spray: 0.169, range: 0.304 };
export const CAMPFIRE = { height: 0.92, size: 0.93, spread: 0.38 };
export const BEACON_FIRE = { height: 3.72, size: 1.62, spread: 0.287 };
export const PIT_RIM = { inner: 0.69, outer: 0.96 };
