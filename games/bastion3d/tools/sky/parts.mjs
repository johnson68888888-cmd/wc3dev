// The moving parts of the sky forge's buildings, power plants and towers: what is cut out of the one-piece mesh and
// the point it turns about. Read off orthographic views of the delivered meshes, in their own units and axes.
// A part is cut out of what the ones before it left, so the small ones come first. `hollow`: depth of the chamber
// behind a door. `drum`: the cut is round, along `axis`, and is closed as a band.
import { above, any, ball, both, box, tube, wedge } from './regions.mjs';

const R = [1, -1];
const side = (k, lo, hi = 9) => (k > 0 ? [lo, hi] : [-hi, -lo]);
const tag = (k) => (k > 0 ? 'R' : 'L');

const salvo = (rows) => any(...rows.map(([z, y]) => tube(0, [y, z], 0.031, [0.085, 9])));
const RIGHT = [
  [0.345, 0.265],
  [0.275, 0.25],
  [0.2, 0.24],
  [0.13, 0.225],
  [0.355, 0.19],
  [0.285, 0.18],
  [0.215, 0.17],
  [0.145, 0.155],
];
const LEFT = [
  [-0.175, 0.245],
  [-0.25, 0.24],
  [-0.32, 0.235],
  [-0.39, 0.225],
  [-0.165, 0.165],
  [-0.24, 0.165],
  [-0.31, 0.16],
  [-0.385, 0.155],
];
const TUBES = [
  [0.305, 0.105, 0.235],
  [0.3, -0.07, 0.235],
  [0.165, 0.115, 0.29],
  [0.155, -0.06, 0.29],
];
const COILS = [0, 0.98, 2.05, Math.PI, 4.1, 5.29];

const TOWERS = {
  T01: [
    ...R.map((k) => ({
      name: `gear${tag(k)}`,
      parent: 'turret',
      at: [-0.083, 0.095, 0.235 * k],
      shape: tube(2, [-0.083, 0.095], 0.088, side(k, 0.212, 0.265)),
    })),
    { name: 'barrel', parent: 'turret', at: [0.12, 0.165, 0], shape: tube(0, [0.165, 0], 0.075, [0.2, 9]) },
    {
      name: 'turret',
      at: [-0.085, 0, 0],
      shape: any(box({ y: [-0.072, 9] }), box({ x: [0.17, 9], y: [-0.118, 9], z: [-0.03, 0.03] })),
    },
  ],
  T02: [
    { name: 'barrel', parent: 'gun', at: [0.175, 0.145, -0.003], shape: box({ x: [0.176, 9], y: [0, 9] }) },
    {
      name: 'gun',
      parent: 'turret',
      at: [-0.07, 0.045, 0],
      shape: any(box({ y: [0.09, 9] }), ...R.map((k) => box({ y: [0.04, 9], z: side(k, 0.145) }))),
    },
    { name: 'turret', at: [-0.14, 0, 0], shape: box({ y: [-0.045, 9] }) },
  ],
  T03: [
    { name: 'barrel', parent: 'gun', at: [0.05, 0.115, 0], shape: box({ x: [0.052, 9], y: [0.05, 9] }) },
    {
      name: 'gun',
      parent: 'turret',
      at: [-0.05, 0.045, 0],
      shape: any(
        box({ y: [0.078, 9] }),
        box({ x: [-9, -0.2], y: [0.02, 9] }),
        ...R.map((k) => box({ x: [-9, -0.06], y: [-0.025, 9], z: side(k, 0.108) })),
      ),
    },
    { name: 'turret', at: [-0.13, 0, 0], shape: box({ y: [-0.052, 9] }) },
  ],
  T04: [{ name: 'orb', at: [0, 0.4, 0], shape: box({ y: [0.326, 9] }) }],
  T05: R.map((k) => ({
    name: `arm${tag(k)}`,
    at: [0.03, -0.15, 0.135 * k],
    shape: box({ y: [-0.195, 9], z: side(k, 0.146) }),
  })),
  T06: [
    { name: 'gear', parent: 'gun', at: [-0.45, 0.172, 0], shape: box({ x: [-9, -0.418], y: [0.03, 9] }) },
    ...[
      [0.283, 0.125, 0.052, [0.247, 0.312]],
      [0.158, 0.14, 0.076, [0.118, 0.2]],
      [-0.022, 0.155, 0.096, [-0.064, 0.018]],
    ].map(([x, y, r, span], k) => ({
      name: `ring${k}`,
      parent: 'gun',
      at: [x, y, 0],
      shape: both(tube(0, [y, 0], 9, span, r), box({ y: [0, 9] })),
    })),
    {
      name: 'gun',
      parent: 'turret',
      at: [-0.3, 0.165, 0],
      shape: any(box({ x: [-0.06, 9], y: [0, 9] }), box({ y: [0.055, 9], z: [-0.106, 0.106] })),
    },
    { name: 'turret', at: [-0.165, 0, 0], shape: box({ y: [-0.028, 9] }) },
  ],
  T07: [
    ...TUBES.map(([y, z, x], k) => ({
      name: `rocket${k}`,
      parent: 'turret',
      at: [x, y, z],
      shape: tube(0, [y, z], 0.05, [x, 9]),
    })),
    { name: 'turret', at: [0.02, 0, 0], shape: box({ y: [-0.162, 9] }) },
  ],
  T08: [
    { name: 'tipsR', parent: 'pods', at: [0, 0, 0], shape: salvo(RIGHT) },
    { name: 'tipsL', parent: 'pods', at: [0, 0, 0], shape: salvo(LEFT) },
    {
      name: 'pods',
      parent: 'turret',
      at: [0, 0.13, 0],
      shape: any(
        ...R.flatMap((k) => [box({ y: [0.045, 9], z: side(k, 0.08) }), box({ y: [-0.02, 9], z: side(k, 0.262) })]),
      ),
    },
    { name: 'turret', at: [-0.02, 0, 0], shape: box({ y: [-0.138, 9] }) },
  ],
  T09: [
    {
      name: 'missile',
      parent: 'rack',
      at: [-0.05, 0.215, 0],
      shape: both(above(0.152, -0.36), box({ x: [-0.29, 9], y: [-0.01, 9], z: [-0.13, 0.13] })),
    },
    {
      name: 'rack',
      parent: 'turret',
      at: [-0.14, 0.1, 0],
      shape: both(above(0.03, -0.4), box({ x: [-0.335, 0.4], z: [-0.075, 0.075] })),
    },
    { name: 'turret', at: [-0.05, 0, 0], shape: box({ y: [-0.178, 9] }) },
  ],
  T10: [
    ...R.flatMap((k) => [
      {
        name: `wing${tag(k)}`,
        parent: 'turret',
        at: [-0.1, 0.145, 0.13 * k],
        shape: box({ x: [-0.2, -0.045], y: [0.108, 9], z: side(k, 0.142) }),
      },
      {
        name: `fin${tag(k)}`,
        parent: 'turret',
        at: [-0.1, 0.05, 0.16 * k],
        shape: box({ x: [-0.2, -0.045], y: [-0.04, 0.108], z: side(k, 0.162) }),
      },
    ]),
    { name: 'barrel', parent: 'turret', at: [0.13, 0.075, 0], shape: box({ x: [0.132, 9], y: [-0.03, 9] }) },
    { name: 'turret', at: [-0.095, 0, 0], shape: box({ y: [-0.092, 9] }) },
  ],
};

const POWER = {
  P01: [
    {
      name: 'wheel',
      at: [0.4, -0.208, 0.033],
      shape: any(tube(0, [-0.208, 0.033], 0.16, [0.374, 0.416]), tube(0, [-0.208, 0.033], 0.045, [0.41, 9])),
    },
    { name: 'piston', at: [0.44, -0.21, -0.145], shape: box({ x: [0.416, 9], y: [-0.25, -0.15], z: [-0.2, -0.1] }) },
  ],
  P02: [
    { name: 'core', at: [0, 0.175, 0.012], shape: ball([0, 0.175, 0.012], 0.066) },
    {
      name: 'ring',
      at: [0, 0.175, 0.012],
      drum: { axis: 0, to: 0 },
      shape: tube(0, [0.175, 0.012], 0.216, [-0.075, 0.075]),
    },
  ],
  P03: [
    {
      name: 'foreR',
      parent: 'armR',
      at: [0.055, 0.285, 0.27],
      shape: box({ x: [-0.06, 9], y: [0.06, 9], z: [-0.03, 0.232] }),
    },
    { name: 'armR', at: [0.04, 0.105, 0.345], shape: box({ x: [-0.06, 9], y: [0.088, 9], z: [0.2, 0.398] }) },
    {
      name: 'foreL',
      parent: 'armL',
      at: [0.055, 0.28, -0.345],
      shape: box({ x: [0.108, 9], y: [0.06, 9], z: [-0.42, -0.1] }),
    },
    { name: 'armL', at: [0.04, 0.105, -0.345], shape: box({ x: [-0.06, 9], y: [0.088, 9], z: [-0.398, -0.15] }) },
  ],
  P04: [
    { name: 'crystal', at: [0.01, 0.2, 0.017], shape: both(tube(1, [0.01, 0.017], 0.056), box({ y: [0.17, 9] })) },
    ...COILS.map((a, k) => ({
      name: `coil${k}`,
      at: [0.01 + Math.cos(a) * 0.13, 0.105, 0.017 + Math.sin(a) * 0.13],
      shape: both(wedge(0.01, 0.017, a, 0.47), tube(1, [0.01, 0.017], 9, [0.052, 9], 0.142)),
    })),
    { name: 'lever', at: [0.03, -0.085, -0.4], shape: box({ y: [-0.055, 9], z: [-9, -0.38] }) },
  ],
  P05: R.map((k) => ({
    name: `claw${tag(k)}`,
    at: [0, 0.2, 0.08 * k],
    shape: box({ y: [0.206, 9], z: side(k, 0.052) }),
  })),
  P06: [
    {
      name: 'orb',
      at: [0, 0.285, 0],
      shape: any(both(ball([0, 0.27, 0], 0.199), box({ y: [0.2, 9] })), box({ y: [0.375, 9] })),
    },
  ],
};

const HALLS = {
  B01B: [
    {
      name: 'claw',
      parent: 'fore',
      at: [0.03, 0.155, 0.1],
      shape: box({ x: [-0.08, 0.14], y: [0, 9], z: [0.045, 0.118] }),
    },
    {
      name: 'fore',
      parent: 'armR',
      at: [0.03, 0.16, 0.2],
      shape: box({ x: [-0.08, 0.14], y: [0.04, 9], z: [0.1, 0.238] }),
    },
    { name: 'armR', at: [0.03, 0, 0.31], shape: box({ x: [-0.05, 0.078], y: [-0.032, 9], z: [0.236, 9] }) },
    {
      name: 'drill',
      parent: 'armL',
      at: [-0.03, 0.12, -0.25],
      shape: box({ x: [-0.25, 0.09], y: [-0.03, 9], z: [-0.272, -0.2] }),
    },
    { name: 'armL', at: [-0.12, -0.02, -0.33], shape: box({ x: [-0.25, 0.06], y: [-0.03, 9], z: [-9, -0.272] }) },
  ],
  B02: [{ name: 'crystal', at: [-0.033, 0.33, 0], shape: both(tube(1, [-0.033, 0], 0.062), box({ y: [0.21, 9] })) }],
  B03: [
    { name: 'core', at: [-0.137, 0.205, 0], shape: both(tube(1, [-0.137, 0], 0.056), box({ y: [0.108, 9] })) },
    ...R.map((k) => ({
      name: `wing${tag(k)}`,
      at: [-0.14, 0.085, 0.152 * k],
      shape: any(
        box({ x: [-0.2, -0.09], y: [0.045, 9], z: side(k, 0.112) }),
        box({ x: [-0.17, -0.11], y: [-0.1, 9], z: side(k, 0.205) }),
      ),
    })),
  ],
  B04C: [
    {
      name: 'visor',
      at: [-0.06, 0.25, 0],
      hollow: 0.05,
      shape: box({ x: [0.0, 9], y: [0.085, 9], z: [-0.105, 0.105] }),
    },
    ...R.map((k) => ({
      name: `door${tag(k)}`,
      at: [-0.06, 0.2, 0.32 * k],
      hollow: 0.16,
      shape: both(above(0.02, -4.6), box({ y: [-0.212, 0.26], z: side(k, 0.212, 0.402) })),
    })),
  ],
  B05: [
    { name: 'hub', at: [0.3, -0.09, 0], shape: tube(0, [-0.09, 0], 0.056, [0.236, 0.4]) },
    { name: 'inner', at: [0.3, -0.09, 0], shape: tube(0, [-0.09, 0], 0.112, [0.236, 0.4]) },
    { name: 'outer', at: [0.3, -0.09, 0], hollow: 0.2, shape: tube(0, [-0.09, 0], 0.178, [0.236, 0.4]) },
  ],
};
export const PARTS = { ...TOWERS, ...POWER, ...HALLS };
