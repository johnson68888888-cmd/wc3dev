// The joints of the emperor's two forms, read off their slices in the art's units. Neither is quite symmetric, so each
// side is written out.
const chain = (name, parent, points, r, tail) =>
  Object.fromEntries(
    points.map((p, i) => [
      `${name}${i + 1}`,
      [i ? `${name}${i}` : parent, p, r[i] ?? r[r.length - 1], points[i + 1] ?? tail],
    ]),
  );
const arm = (s, [shoulder, elbow, wrist, tip]) => ({
  [`Arm${s}`]: ['Chest', shoulder, 0.05, elbow],
  [`Fore${s}`]: [`Arm${s}`, elbow, 0.035, wrist],
  [`Hand${s}`]: [`Fore${s}`, wrist, 0.035, tip],
});
const leg = (s, [hip, knee, hock, ankle, toe]) => ({
  [`Thigh${s}`]: ['Hips', hip, 0.055, knee],
  [`Shin${s}`]: [`Thigh${s}`, knee, 0.035, hock],
  [`Hock${s}`]: [`Shin${s}`, hock, 0.035, ankle],
  [`Pad${s}`]: [`Hock${s}`, ankle, 0.035, toe],
});
/** A wing: its arm from the root to the round hub, the blades above the hub's line and those below. */
const wing = (name, parent, [root, hub, over, under]) => ({
  [`${name}1`]: [parent, root, 0.022, hub],
  [`${name}2`]: [`${name}1`, hub, 0.04, over],
  [`${name}3`]: [`${name}1`, hub, 0.04, under],
});
const LIMBS = {
  legs: Object.fromEntries(['R', 'L'].map((s) => [`foot${s}`, ['Thigh', 'Shin', 'Hock', 'Pad'].map((b) => b + s)])),
  arms: Object.fromEntries(['R', 'L'].map((s) => [`hand${s}`, ['Arm', 'Fore', 'Hand'].map((b) => b + s)])),
};
const smooth = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** Blades and whatever is not their own wing. */
const strangers = (a, b) => {
  const [p, q] = [/^(Wing|Low)[RL]/.exec(a)?.[0], /^(Wing|Low)[RL]/.exec(b)?.[0]];
  if (p === q) return false;
  const root = (n) => /^(Wing|Low)[RL]1$/.test(n);
  return !((p ? root(a) : true) && (q ? root(b) : true));
};
/** The two blade bones run into each other: `across` tells a point's share of the outer one, `near` how much of it
 *  still belongs to the arm. */
const fanned = (across, near) => (p, bone) => {
  const [, stem, n] = /^((?:Wing|Low)[RL])([23])$/.exec(bone) ?? [];
  if (!n) return undefined;
  const [root, outer] = [near(p, stem), across(p, stem)];
  return [
    [`${stem}2`, (1 - root) * outer],
    [`${stem}3`, (1 - root) * (1 - outer)],
    [`${stem}1`, root],
  ];
};
/** The first form's sheet of blades: it hangs behind the arms, and outside the thighs lower down. */
function behind(x, y, out) {
  if (x < 0.005 || out < 0.05 || y > 0.33 || y < -0.32) return false;
  const back = y > 0.19 ? 0.175 : y > -0.02 ? 0.108 : 0.128;
  if (x > back) return false;
  if (y > -0.02) return !(y < 0.13 && x > 0.095 && out < 0.24);
  return !(out < 0.1 || (x > 0.075 && out < 0.2) || (y < -0.12 && out < 0.24));
}
function highWing(s, out, y, x) {
  if (y > 0.14 && out < 0.16) return y > 0.14 + (out - 0.05) * 0.7 ? `Wing${s}1` : `Wing${s}3`;
  if (y > 0.2 && x > 0.09 && out < 0.19) return `Wing${s}1`;
  return out > 0.175 + (0.3 - y) * 0.28 ? `Wing${s}2` : `Wing${s}3`;
}
const J2 = {
  rows: {
    Hips: [null, [0.15, -0.03, 0.015], 0.06, [0.16, 0.04, 0.015]],
    Chest: ['Hips', [0.16, 0.06, 0.015], 0.075, [0.17, 0.16, 0.015]],
    ...chain(
      'Neck',
      'Chest',
      [
        [0.13, 0.2, 0.025],
        [0.115, 0.265, 0.045],
        [0.125, 0.325, 0.04],
      ],
      [0.045],
      [0.165, 0.355, 0.02],
    ),
    Head: ['Neck3', [0.175, 0.345, 0.01], 0.035, [0.23, 0.27, -0.03]],
    ...chain(
      'Tail',
      'Hips',
      [
        [0.02, -0.06, 0.02],
        [-0.09, -0.11, 0.045],
        [-0.19, -0.17, 0.11],
        [-0.25, -0.24, 0.22],
        [-0.21, -0.3, 0.34],
        [-0.1, -0.345, 0.38],
        [-0.045, -0.36, 0.23],
      ],
      [0.06, 0.055, 0.05, 0.045, 0.04, 0.03, 0.02],
      [-0.03, -0.32, 0],
    ),
    ...arm('R', [
      [0.16, 0.165, 0.11],
      [0.15, 0.075, 0.19],
      [0.2, 0.01, 0.265],
      [0.25, -0.01, 0.31],
    ]),
    ...arm('L', [
      [0.155, 0.165, -0.08],
      [0.13, 0.075, -0.155],
      [0.19, 0.01, -0.22],
      [0.23, 0, -0.27],
    ]),
    ...leg('R', [
      [0.17, -0.04, 0.075],
      [0.2, -0.155, 0.13],
      [0.08, -0.235, 0.155],
      [0.12, -0.325, 0.2],
      [0.22, -0.36, 0.24],
    ]),
    ...leg('L', [
      [0.17, -0.04, -0.045],
      [0.185, -0.155, -0.105],
      [0.06, -0.235, -0.11],
      [0.095, -0.325, -0.155],
      [0.2, -0.36, -0.21],
    ]),
    ...wing('WingR', 'Chest', [
      [0.08, 0.17, 0.065],
      [0.11, 0.305, 0.195],
      [0.08, -0.2, 0.44],
      [0.06, 0, 0.2],
    ]),
    ...wing('WingL', 'Chest', [
      [0.08, 0.17, -0.035],
      [0.1, 0.305, -0.16],
      [0.07, -0.2, -0.41],
      [0.05, 0, -0.17],
    ]),
  },
  ...LIMBS,
  rule([x, y, z]) {
    const [s, out] = [z > 0.0175 ? 'R' : 'L', Math.abs(z - 0.0175)];
    return behind(x, y, out) ? highWing(s, out, y, x) : undefined;
  },
};
const J3 = {
  rows: {
    Hips: [null, [0.1, -0.1, 0.015], 0.06, [0.11, -0.04, 0.015]],
    Chest: ['Hips', [0.11, -0.02, 0.015], 0.075, [0.13, 0.06, 0.01]],
    ...chain(
      'Neck',
      'Chest',
      [
        [0.075, 0.1, 0.025],
        [0.055, 0.155, 0.045],
        [0.065, 0.21, 0.04],
      ],
      [0.045],
      [0.09, 0.235, 0.025],
    ),
    Head: ['Neck3', [0.1, 0.225, 0.01], 0.035, [0.14, 0.17, -0.025]],
    ...chain(
      'Tail',
      'Hips',
      [
        [-0.02, -0.13, 0.02],
        [-0.12, -0.18, 0.05],
        [-0.21, -0.25, 0.13],
        [-0.25, -0.3, 0.24],
        [-0.2, -0.36, 0.36],
        [-0.08, -0.405, 0.38],
        [-0.005, -0.42, 0.2],
      ],
      [0.06, 0.055, 0.05, 0.045, 0.04, 0.03, 0.02],
      [0, -0.38, 0.03],
    ),
    ...arm('R', [
      [0.12, 0.06, 0.1],
      [0.12, -0.015, 0.165],
      [0.16, -0.08, 0.215],
      [0.24, -0.105, 0.25],
    ]),
    ...arm('L', [
      [0.09, 0.06, -0.07],
      [0.07, -0.01, -0.13],
      [0.14, -0.08, -0.185],
      [0.19, -0.12, -0.22],
    ]),
    ...leg('R', [
      [0.14, -0.1, 0.07],
      [0.17, -0.225, 0.125],
      [0.06, -0.285, 0.14],
      [0.13, -0.385, 0.19],
      [0.21, -0.43, 0.23],
    ]),
    ...leg('L', [
      [0.12, -0.1, -0.04],
      [0.1, -0.225, -0.1],
      [-0.02, -0.29, -0.095],
      [0.03, -0.39, -0.15],
      [0.11, -0.43, -0.2],
    ]),
    ...wing('WingR', 'Chest', [
      [0.01, 0.085, 0.07],
      [0, 0.25, 0.205],
      [-0.01, 0.38, 0.4],
      [-0.02, 0.1, 0.33],
    ]),
    ...wing('WingL', 'Chest', [
      [0.03, 0.085, -0.06],
      [0.03, 0.25, -0.195],
      [0.03, 0.38, -0.4],
      [0.02, 0.1, -0.33],
    ]),
    ...wing('LowR', 'Hips', [
      [0.02, -0.1, 0.1],
      [0.01, -0.035, 0.255],
      [0, -0.2, 0.43],
      [0, -0.12, 0.3],
    ]),
    ...wing('LowL', 'Hips', [
      [0.03, -0.1, -0.09],
      [0.025, -0.035, -0.24],
      [0.03, -0.2, -0.42],
      [0.02, -0.12, -0.29],
    ]),
  },
  ...LIMBS,
  rule([x, y, z]) {
    const [s, out] = [z > 0.006 ? 'R' : 'L', Math.abs(z - 0.006)];
    if (x > (z > 0 ? 0.048 : 0.062) || x < -0.055 || out < 0.045) return undefined;
    const low = y < 0.01 - Math.max(0, out - 0.27) * 0.6;
    if (low) return lowWing(s, out, y, x);
    if (y < 0.03 && out < 0.11) return undefined;
    // along the arm to the hub, then the fan above and the fan below
    if (out < 0.185) return y > 0.06 + (out - 0.05) * 1.05 ? `Wing${s}1` : `Wing${s}3`;
    if (Math.hypot(out - 0.2, y - 0.25) < 0.03) return `Wing${s}1`;
    return y > 0.25 + (out - 0.2) * 0.12 ? `Wing${s}2` : `Wing${s}3`;
  },
};
function lowWing(s, out, y, x) {
  if (out < 0.1 || (y < -0.12 && out < 0.145) || (y < -0.19 && out < 0.24) || y < -0.32) return undefined;
  if (s === 'R' && y < -0.24 && out < 0.36 && x < -0.03) return undefined;
  if (out < 0.235) return y > -0.125 + (out - 0.1) * 0.55 ? `Low${s}1` : `Low${s}3`;
  if (Math.hypot(out - 0.247, y + 0.035) < 0.026) return `Low${s}1`;
  return out > 0.25 + (-0.03 - y) * 0.45 ? `Low${s}2` : `Low${s}3`;
}
J2.fan = fanned(
  ([, y, z]) => {
    const below = Math.max(0.03, 0.3 - y);
    return smooth(-0.16 * below, 0.42 * below, Math.abs(z - 0.0175) - 0.175 - (0.3 - y) * 0.2);
  },
  ([, , z]) => 1 - smooth(0.05, 0.17, Math.abs(z - 0.0175)),
);
J3.fan = fanned(
  ([, y, z], stem) => {
    const out = Math.abs(z - 0.006);
    // the angle round the hub, from the blades that point down to those that point up or out
    if (stem.startsWith('Low')) return smooth(-1.75, -0.55, Math.atan2(y + 0.035, Math.max(0.001, out - 0.23)));
    return smooth(-1.3, 0.6, Math.atan2(y - 0.25, Math.max(0.001, out - 0.18)));
  },
  ([, , z], stem) => 1 - smooth(...(stem.startsWith('Low') ? [0.1, 0.22] : [0.06, 0.19]), Math.abs(z - 0.006)),
);
J2.apart = J3.apart = strangers;
export const FORMS = { J2, J3 };
