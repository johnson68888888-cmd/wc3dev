// The star goddess writes: the field is her book. She turns its pages with one arm and shuts it with two fingers.
import { table } from '../duty/keys.mjs';
import { REST, UP } from './goddess-stand.mjs';
import { hung } from './shared.mjs';

/** The leaf is caught low on one side, thrown over her head and slammed down on the other. `m` -1: her left arm. */
function leaf([lift, slap], seconds, m) {
  const [hand, pole, wrist, curl] = ['hand', 'pole', 'wrist', 'curl'].map((n) => n + (m > 0 ? 'R' : 'L'));
  const yaw = (p, y, r = 0) => [p, y * m, r * m];
  return table(REST, [
    [0, REST],
    [
      lift - 0.08,
      {
        hip: [0, UP - 0.06, 0.03 * m],
        hips: yaw(6, 12),
        chest: yaw(14, 22, 6),
        head: yaw(4, -34),
        [hand]: [0.2, -0.34, 0.4],
        [pole]: [-0.4, -0.3, 0.9],
        [wrist]: [0, 0, -50],
        [curl]: [0.2],
      },
    ],
    [lift, { [hand]: [0.22, -0.28, 0.42] }],
    [
      slap - 0.2,
      {
        hip: [-0.04, UP + 0.18, 0],
        hips: yaw(-6, 4),
        chest: yaw(-20, 4),
        head: yaw(-10, -6),
        [hand]: [0.06, 0.53, 0.14],
        [pole]: [-0.2, -0.4, 1],
        [wrist]: [0, 0, -20],
        [curl]: [0],
        ...hung(UP + 0.18),
      },
    ],
    [slap - 0.1, { [hand]: [0.05, 0.54, 0.1], chest: yaw(-22, 0), hip: [-0.05, UP + 0.2, 0] }],
    [
      slap,
      {
        hip: [0.1, UP - 0.06, 0],
        hips: yaw(12, -12),
        waist: [6, 0, 0],
        chest: yaw(24, -18),
        head: yaw(-20, 24),
        [hand]: [0.46, -0.24, -0.14],
        [wrist]: [0, 0, -50],
        ...hung(UP - 0.04),
      },
    ],
    [slap + 0.26, { [hand]: [0.44, -0.28, -0.12], chest: yaw(20, -16), hips: yaw(10, -10) }],
    [seconds, REST],
  ]);
}
const WINTER = [0.32, 0.8];
const THUNDER = [0.3, 0.74];
/** Opened with both hands, raised until it stands, and shut without haste between two palms. */
const LAST = [0.7, 1.25, 2.6];
const both = (at, more = {}) => ({ handL: at, handR: at, ...more });
const last = table(REST, [
  [0, REST],
  [
    0.42,
    {
      hip: [0, UP - 0.06, 0],
      hips: [6, 0, 0],
      chest: [16, 0, 0],
      head: [10, 0, 0],
      ...both([0.38, -0.06, -0.12]),
      poleL: [-0.3, -0.5, 1],
      poleR: [-0.3, -0.5, 1],
      wristL: [0, 0, 10],
      wristR: [0, 0, 10],
      curlL: [0.1],
      curlR: [0.1],
    },
  ],
  [0.56, { ...both([0.38, -0.02, -0.13]) }],
  [
    LAST[0],
    {
      hip: [0.04, UP, 0],
      hips: [4, 0, 0],
      chest: [8, 0, 0],
      head: [-4, 0, 0],
      ...both([0.34, -0.1, 0.44]),
      wristL: [0, 0, -40],
      wristR: [0, 0, -40],
    },
  ],
  [0.92, { ...both([0.3, -0.24, 0.42]), chest: [12, 0, 0] }],
  [
    LAST[1],
    {
      hip: [-0.02, UP + 0.24, 0],
      hips: [-6, 0, 0],
      chest: [-20, 0, 0],
      head: [-8, 0, 0],
      ...both([0.16, 0.42, 0.3]),
      wristL: [0, 0, -30],
      wristR: [0, 0, -30],
      ...hung(UP + 0.24),
    },
  ],
  [1.7, { hip: [-0.02, UP + 0.3, 0], ...both([0.14, 0.44, 0.34]), ...hung(UP + 0.3) }],
  [
    2.2,
    {
      hip: [0, UP + 0.3, 0],
      hips: [-2, 0, 0],
      chest: [-6, 0, 0],
      head: [8, 0, 0],
      ...both([0.36, 0.12, 0.38]),
      wristL: [0, 0, 0],
      wristR: [0, 0, 0],
    },
  ],
  [2.36, { ...both([0.38, 0.11, 0.32]) }],
  [
    LAST[2],
    {
      hip: [0.03, UP + 0.22, 0],
      hips: [4, 0, 0],
      chest: [8, 0, 0],
      head: [10, 0, -4],
      ...both([0.42, 0.04, -0.15]),
      wristL: [0, 0, 6],
      wristR: [0, 0, 6],
      ...hung(UP + 0.22),
    },
  ],
  [3.2, { ...both([0.41, 0.02, -0.15]), hip: [0.02, UP + 0.14, 0], head: [6, 0, -4], ...hung(UP + 0.14) }],
  [4.1, REST],
]);
export const BOOK_CLIPS = [
  { name: 'Winter', seconds: 1.6, loop: false, hits: WINTER, key: leaf(WINTER, 1.6, -1) },
  { name: 'Thunder', seconds: 1.6, loop: false, hits: THUNDER, key: leaf(THUNDER, 1.6, 1) },
  { name: 'Ultimate', seconds: 4.1, loop: false, hits: LAST, key: last },
];
