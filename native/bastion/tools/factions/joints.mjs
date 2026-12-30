// Where the joints of every body lie, measured on its thinned mesh: shares of its height, from the middle of the feet,
// +X to its own left and +Z ahead. weigh.py binds the skin to the bones between them, author.mjs moves them.
import { BODIES } from './bodies.mjs';

const MIDDLE = ['Base', 'Waist', 'Chest', 'Neck'];
/** One limb on both sides, the right one a mirror of the left. */
const both = (rows) =>
  Object.entries(rows).flatMap(([name, [parent, x, y, z, ...tip]]) =>
    ['L', 'R'].map((s) => {
      const k = s === 'L' ? 1 : -1;
      const up = MIDDLE.includes(parent) ? parent : parent + s;
      return [name + s, [up, k * x, y, z, ...tip.map((v, i) => (i ? v : k * v))]];
    }),
  );
const body = (middle, limbs) => Object.fromEntries([...Object.entries(middle), ...both(limbs)]);
/** Hanging cloth in two lengths: where it is sewn on, its middle and its hem. */
const cloth = (name, parent, a, b, c) => ({ [name]: [parent, ...a], [`${name}Low`]: [name, ...b, ...c] });

// name: [parent, x, y, z, and where the bone ends when no other joint goes on from it]
const JOINTS = {
  'sky-sentry': body(
    {
      Base: ['', 0, 0.48, -0.02],
      Waist: ['Base', 0, 0.51, -0.01],
      Chest: ['Waist', 0, 0.58, -0.01],
      Neck: ['Chest', 0, 0.755, 0],
      Plume: ['Neck', 0, 0.895, 0, 0.02, 1, -0.03],
      ...cloth('TabF', 'Base', [0, 0.485, 0.067], [0, 0.37, 0.068], [0, 0.245, 0.075]),
      ...cloth('TabB', 'Base', [0, 0.485, -0.09], [0, 0.37, -0.09], [0, 0.245, -0.105]),
    },
    {
      Arm: ['Chest', 0.155, 0.694, -0.028],
      Elbow: ['Arm', 0.215, 0.561, -0.034],
      Hand: ['Elbow', 0.262, 0.464, 0.018],
      Grip: ['Hand', 0.274, 0.41, 0.025, 0.27, 0.33, 0.035],
      Thigh: ['Base', 0.106, 0.45, -0.03],
      Knee: ['Thigh', 0.124, 0.235, -0.02],
      Foot: ['Knee', 0.124, 0.094, -0.017],
      Toe: ['Foot', 0.138, 0.03, 0.05, 0.14, 0.02, 0.12],
    },
  ),
  'sky-marksman': body(
    {
      Base: ['', 0, 0.56, 0],
      Waist: ['Base', 0, 0.62, 0],
      Chest: ['Waist', 0, 0.7, 0],
      Neck: ['Chest', 0, 0.875, 0.02, 0, 0.98, 0.03],
    },
    {
      Arm: ['Chest', 0.115, 0.8, 0],
      Elbow: ['Arm', 0.16, 0.672, -0.005],
      Hand: ['Elbow', 0.215, 0.54, 0.046],
      Grip: ['Hand', 0.224, 0.495, 0.055, 0.22, 0.44, 0.06],
      Thigh: ['Base', 0.055, 0.545, 0.01],
      Knee: ['Thigh', 0.092, 0.289, -0.005],
      Foot: ['Knee', 0.127, 0.09, -0.02],
      Toe: ['Foot', 0.14, 0.03, 0.04, 0.155, 0.01, 0.11],
      CoatF: ['Base', 0.075, 0.58, 0.065],
      CoatFLow: ['CoatF', 0.13, 0.42, 0.075, 0.155, 0.24, 0.08],
      CoatB: ['Base', 0.06, 0.58, -0.055],
      CoatBLow: ['CoatB', 0.095, 0.42, -0.085, 0.11, 0.25, -0.11],
    },
  ),
  'arcane-apprentice': body(
    {
      Base: ['', 0, 0.54, 0],
      Waist: ['Base', 0, 0.61, 0],
      Chest: ['Waist', 0, 0.7, 0],
      Neck: ['Chest', 0, 0.855, 0.012, 0, 0.98, 0.02],
    },
    {
      Arm: ['Chest', 0.1, 0.8, -0.003],
      Elbow: ['Arm', 0.148, 0.645, -0.007],
      Hand: ['Elbow', 0.18, 0.527, 0.036],
      Grip: ['Hand', 0.18, 0.49, 0.05, 0.172, 0.445, 0.055],
      Thigh: ['Base', 0.055, 0.52, 0],
      Knee: ['Thigh', 0.088, 0.27, 0],
      Foot: ['Knee', 0.109, 0.075, -0.012],
      Toe: ['Foot', 0.117, 0.02, 0.05, 0.12, 0.015, 0.1],
      CoatF: ['Base', 0.055, 0.57, 0.06],
      CoatFLow: ['CoatF', 0.09, 0.43, 0.08, 0.1, 0.29, 0.09],
      CoatB: ['Base', 0.055, 0.57, -0.055],
      CoatBLow: ['CoatB', 0.085, 0.43, -0.075, 0.09, 0.28, -0.09],
    },
  ),
  'arcane-sentinel': body(
    {
      Base: ['', 0, 0.55, -0.01],
      Waist: ['Base', 0, 0.6, -0.01],
      Chest: ['Waist', 0, 0.67, -0.01],
      Neck: ['Chest', 0, 0.862, 0, 0, 0.98, 0.01],
      ...cloth('TabF', 'Base', [0, 0.56, 0.067], [0, 0.4, 0.063], [0, 0.19, 0.06]),
      ...cloth('TabB', 'Base', [0, 0.56, -0.075], [0, 0.4, -0.08], [0, 0.21, -0.08]),
    },
    {
      Arm: ['Chest', 0.135, 0.8, -0.017],
      Elbow: ['Arm', 0.186, 0.64, -0.03],
      Hand: ['Elbow', 0.225, 0.5, 0.014],
      Grip: ['Hand', 0.235, 0.43, 0.02, 0.22, 0.35, 0.03],
      Thigh: ['Base', 0.078, 0.54, -0.02],
      Knee: ['Thigh', 0.116, 0.317, -0.024],
      Foot: ['Knee', 0.134, 0.122, -0.02],
      Toe: ['Foot', 0.142, 0.035, 0.03, 0.145, 0.02, 0.09],
    },
  ),
  'calamity-bonebearer': body(
    {
      Base: ['', 0, 0.56, -0.1],
      Waist: ['Base', 0, 0.61, -0.13],
      Chest: ['Waist', 0, 0.73, -0.14],
      Neck: ['Chest', 0, 0.865, 0.04, 0, 0.8, 0.17],
      ...cloth('TabF', 'Base', [0, 0.58, -0.045], [0, 0.38, -0.043], [0, 0.17, -0.045]),
      ...cloth('TabB', 'Base', [0, 0.58, -0.15], [0, 0.45, -0.18], [0, 0.29, -0.19]),
    },
    {
      Arm: ['Chest', 0.145, 0.8, 0],
      Elbow: ['Arm', 0.191, 0.617, -0.02],
      Hand: ['Elbow', 0.225, 0.485, 0.032],
      Grip: ['Hand', 0.24, 0.38, 0.055, 0.245, 0.25, 0.07],
      Rag: ['Chest', 0.13, 0.74, 0.02, 0.125, 0.5, 0.03],
      Thigh: ['Base', 0.085, 0.53, -0.09],
      Knee: ['Thigh', 0.127, 0.33, 0.012],
      Foot: ['Knee', 0.138, 0.125, -0.004],
      Toe: ['Foot', 0.17, 0.03, 0.07, 0.19, 0.01, 0.13],
    },
  ),
  'calamity-fallen': body(
    {
      Base: ['', 0, 0.53, 0.01],
      Waist: ['Base', 0, 0.57, 0.01],
      Chest: ['Waist', 0, 0.65, 0.01],
      Neck: ['Chest', 0, 0.78, 0.02, 0, 0.95, 0.03],
      ...cloth('TabF', 'Base', [0, 0.52, 0.07], [0, 0.38, 0.07], [0, 0.21, 0.07]),
      ...cloth('TabB', 'Base', [0, 0.52, -0.04], [0, 0.38, -0.045], [0, 0.22, -0.043]),
    },
    {
      Arm: ['Chest', 0.1, 0.745, -0.005],
      Elbow: ['Arm', 0.151, 0.617, -0.003],
      Hand: ['Elbow', 0.194, 0.485, 0.02],
      Grip: ['Hand', 0.2, 0.44, 0.028, 0.192, 0.37, 0.035],
      Wing: ['Chest', 0.065, 0.74, -0.045],
      WingTip: ['Wing', 0.13, 0.85, -0.1, 0.18, 0.68, -0.11],
      Thigh: ['Base', 0.06, 0.51, 0.01],
      Knee: ['Thigh', 0.085, 0.29, 0.025],
      Foot: ['Knee', 0.113, 0.066, 0],
      Toe: ['Foot', 0.125, 0.018, 0.06, 0.13, 0.01, 0.11],
    },
  ),
  // Half machine, half flesh: the right arm is a thin rod, the left one hangs to the ground.
  'calamity-husk': {
    Base: ['', -0.033, 0.56, -0.01],
    Waist: ['Base', -0.033, 0.605, -0.01],
    Chest: ['Waist', -0.033, 0.68, 0],
    Neck: ['Chest', -0.033, 0.845, 0.045, -0.033, 0.93, 0.07],
    ArmR: ['Chest', -0.2, 0.8, -0.005],
    ElbowR: ['ArmR', -0.271, 0.631, -0.015],
    HandR: ['ElbowR', -0.318, 0.485, 0.01],
    GripR: ['HandR', -0.325, 0.43, 0.02, -0.305, 0.37, 0.03],
    ArmL: ['Chest', 0.15, 0.82, -0.005],
    ElbowL: ['ArmL', 0.225, 0.62, -0.03],
    HandL: ['ElbowL', 0.29, 0.325, 0.065],
    GripL: ['HandL', 0.285, 0.23, 0.08, 0.235, 0.1, 0.1],
    ThighR: ['Base', -0.138, 0.545, -0.02],
    KneeR: ['ThighR', -0.159, 0.317, -0.02],
    FootR: ['KneeR', -0.173, 0.1, -0.03],
    ToeR: ['FootR', -0.185, 0.03, 0.03, -0.19, 0.02, 0.1],
    ThighL: ['Base', 0.071, 0.545, -0.02],
    KneeL: ['ThighL', 0.095, 0.338, -0.02],
    FootL: ['KneeL', 0.113, 0.1, -0.03],
    ToeL: ['FootL', 0.125, 0.03, 0.03, 0.13, 0.02, 0.1],
  },
};

/** The larva in metres: three legs a side, two scythes, a tail, and jaws under the shell. */
export const LEGS = {
  LegAL: [
    [0.583, 0.59, 0.533],
    [0.825, 0.5, 0.76],
    [1.066, 0.02, 1.589],
  ],
  LegBL: [
    [0.7, 0.6, 0.18],
    [1.05, 0.72, 0.18],
    [1.503, 0.02, 0.81],
  ],
  LegCL: [
    [0.724, 0.6, -0.397],
    [0.95, 0.74, -0.9],
    [1.518, 0.02, -1.126],
  ],
  LegAR: [
    [-0.558, 0.59, 0.533],
    [-0.81, 0.5, 0.76],
    [-0.835, 0.02, 1.589],
  ],
  LegBR: [
    [-0.684, 0.6, 0.18],
    [-1.01, 0.72, 0.18],
    [-1.473, 0.02, 0.61],
  ],
  LegCR: [
    [-0.634, 0.6, -0.397],
    [-0.86, 0.74, -0.8],
    [-1.523, 0.02, -1.15],
  ],
};
const larva = {
  Base: ['', 0, 0.6, 0],
  Chest: ['Base', 0, 0.68, 0.25, 0, 0.72, 0.75],
  Hind: ['Base', 0, 0.68, -0.1, 0, 0.72, -0.5],
  Neck: ['Chest', 0.03, 0.55, 0.75, 0.03, 0.55, 1.1],
  Tail: ['Hind', -0.055, 0.72, -0.65],
  TailTip: ['Tail', -0.2, 0.65, -1.15, -0.347, 0.68, -1.906],
  ScytheL: ['Chest', 0.397, 0.5, 0.81],
  BladeL: ['ScytheL', 0.583, 0.44, 1.06, 0.297, 0.287, 1.905],
  ScytheR: ['Chest', -0.317, 0.5, 0.784],
  BladeR: ['ScytheR', -0.422, 0.56, 1.06, -0.1, 0.42, 1.765],
};
for (const [name, [hip, knee, tip]] of Object.entries(LEGS)) {
  larva[name] = ['Base', ...hip];
  const shin = name.replace('Leg', 'Shin');
  larva[shin] = [name, ...knee];
  // The claw it stands on carries no skin of its own.
  larva[`${name}Tip`] = [shin, ...tip];
}
JOINTS['calamity-broodling'] = larva;

/** In metres. */
export function jointsOf(id) {
  const k = id === 'calamity-broodling' ? 1 : BODIES[id].high;
  return Object.entries(JOINTS[id]).map(([name, [parent, ...v]]) => ({
    name,
    parent,
    at: v.slice(0, 3).map((x) => x * k),
    tip: v.length > 3 ? v.slice(3).map((x) => x * k) : null,
  }));
}
