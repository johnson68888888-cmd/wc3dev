// How the bodies of the factions die: thrown on their backs, or down on their knees and then on their faces.
// `hip`: how high the hips stand, `thick`: how high they lie, both in shares of the height.
export const back = (hip, thick, side = 1) => [
  [0, {}],
  [
    0.14,
    { chest: [-0.22, 0.25 * side, 0], waist: [-0.12, 0.1 * side, 0], head: [0.25, 0, 0], hips: [0, -0.02, -0.03] },
  ],
  [
    0.34,
    {
      hips: [0.01 * side, -0.1, -0.11],
      lean: [-0.4, 0.12 * side, 0.06 * side],
      waist: [-0.1, 0.1 * side, 0],
      chest: [0.1, 0.12 * side, 0],
      head: [0.3, 0, 0],
      footL: [0.05, 0, 0, -0.1, 0],
      footR: [-0.02, 0, 0, 0.2, 0],
      loose: [0.1],
    },
  ],
  [
    0.66,
    {
      hips: [0.02 * side, thick - hip, -0.24],
      lean: [-1.36, 0.16 * side, 0.05 * side],
      waist: [0.05, 0, 0],
      chest: [0.12, 0.05 * side, 0],
      head: [0.24, 0.2 * side, 0],
      footL: [0.03, 0.09, 0.02, 0.2, 0.1],
      footR: [0.02, 0.04, 0.02, 0.35, 0.2],
      loose: [1],
    },
  ],
  [
    0.78,
    {
      hips: [0.02 * side, thick - hip + 0.012, -0.25],
      lean: [-1.44, 0.16 * side, 0.05 * side],
      head: [0.02, 0.3 * side, 0.05],
    },
  ],
  [
    0.94,
    {
      hips: [0.02 * side, thick - hip, -0.25],
      lean: [-1.53, 0.16 * side, 0.05 * side],
      waist: [0.02, 0, 0],
      chest: [0, 0.04 * side, 0],
      head: [-0.04, 0.42 * side, 0.05],
      footL: [0, 0.03, 0.03, 0.5, 0.25],
      footR: [0, 0, 0.03, 0.55, 0.3],
    },
  ],
];
export const face = (hip, thick, side = 1) => [
  [0, {}],
  [0.13, { chest: [-0.16, -0.2 * side, 0], waist: [-0.08, 0, 0], head: [-0.2, 0, 0], hips: [0, -0.02, -0.02] }],
  [
    0.4,
    {
      hips: [0.01 * side, -0.52 * hip, 0.03],
      lean: [0.12, 0.05 * side, 0.03 * side],
      waist: [0.2, 0, 0],
      chest: [0.26, 0.06 * side, 0.05 * side],
      head: [0.4, 0, 0],
      footL: [-0.2, 0.015, 0, 0.95, 0],
      footR: [-0.24, 0.015, 0, 0.95, 0],
      loose: [0],
    },
  ],
  [
    0.52,
    {
      hips: [0.01 * side, -0.53 * hip, 0.04],
      lean: [0.2, 0.05 * side, 0.03 * side],
      chest: [0.3, 0.06 * side, 0.05 * side],
    },
  ],
  [
    0.8,
    {
      hips: [0.01 * side, thick - hip, 0.12],
      lean: [1.42, 0.1 * side, 0.03 * side],
      waist: [0.02, 0, 0],
      chest: [-0.04, 0.04 * side, 0],
      head: [-0.2, 0.3 * side, 0],
      footL: [0, 0.02, 0.02, 1, 0.1],
      footR: [0, 0.05, 0.02, 1, 0.1],
      loose: [1],
    },
  ],
  [
    0.93,
    {
      hips: [0.01 * side, thick - hip, 0.12],
      lean: [1.5, 0.1 * side, 0.03 * side],
      chest: [0.02, 0.04 * side, 0],
      head: [-0.12, 0.5 * side, 0],
      footL: [0, 0, 0.02, 1.1, 0.1],
      footR: [0, 0, 0.02, 1.1, 0.1],
    },
  ],
];
/** Adds what one body does with its hands to a common fall. */
export const plus = (rows, own) => {
  const out = rows.map(([t, all]) => [t, { ...all }]);
  for (const [t, all] of own) {
    const row = out.find((r) => r[0] === t);
    if (row) Object.assign(row[1], all);
    else out.push([t, all]);
  }
  return out.sort((a, b) => a[0] - b[0]);
};
