// Poses of the fallen emperor that several of his motions share; see eclipse-keys.mjs.
/** The sword drawn back behind his right shoulder, or both hands on it high over his head. */
export const COILED = { grip: [-0.02, 0.12, 0.25], az: 128, el: 14, cut: 88, twist: -38, bow: -4, roll: 6, look: 20 };
export const HIGH = { hold: 1, grip: [0.1, 0.33, 0.05], az: 0, el: 118, cut: 0, bow: -16, lean: -6, nod: 8 };
export const BURIED = { hold: 1, grip: [0.27, -0.06, 0.03], az: 0, el: -58, cut: 0, bow: 26, lean: 20, nod: -24 };
export const WIDE = { lift: [16, -10], fore: [-22, -18], curl: [-8, -8] };
export const SHROUD = { fore: [88, 96], curl: [66, 60], fold: [0.35, 0.3], lift: [14, -4] };
export const TUCKED = { fore: [-46, -40], fold: [1, 0.95], lift: [-6, 6] };
/** One knee on the ground, the other foot set before it; his hips are then `y` -0.27. */
export const KNELT = [84, 102, 7, -30, 2, 94, 5, 10];
