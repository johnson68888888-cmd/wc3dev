// How the retinue steps out of the coffins: the same three steps for all, over the same way as in servant.ts.
/** As he lies in it: the blade on his breast. */
export const coffined = {
  bow: -2,
  nod: -22,
  grip: [0.12, 0.14, 0.03],
  az: 0,
  el: -88,
  left: [0.12, 0.1, 0.05],
  point: [0.3, 0.6, -1],
  sway: 0.2,
};
/** Rows from how he lies to how he walks away. */
export const steps = (lies, goes) => [
  [0, lies],
  [0.16, { ...lies, nod: 8 }, 'out'],
  [0.28, { ...lies, nod: 0, lean: 8 }],
  [0.5, { ...goes, lean: 9, y: -0.03, twist: 8, feet: [0.16, 0, -10, -0.27, 0.01, 30], tail: 18 }, 'line'],
  [0.72, { ...goes, lean: 9, y: -0.03, twist: -8, feet: [-0.125, 0, 26, 0.16, 0, -10], tail: 24 }, 'line'],
  [0.95, { ...goes, lean: 5, y: -0.03, twist: 4, feet: [0.03, 0, -4, -0.14, 0, 26], tail: 24 }, 'line'],
  [1.25, goes.right ? goes : {}],
];
