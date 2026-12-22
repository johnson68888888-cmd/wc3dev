// C2 at rest, struck and dying (claw.mjs has the rest of the clips).
import { table } from '../duty/keys.mjs';

export const REST = Object.fromEntries(
  [
    'hip',
    'Hull',
    'Tail1',
    'Tail2',
    'Tail3',
    'Tail4',
    'Fan',
    'FanR',
    'FanL',
    'ArmR',
    'ForeR',
    'PalmR',
    'GripR',
    'JawR',
    'ArmL',
    'ForeL',
    'PalmL',
    'GripL',
    'JawL',
    'RF',
    'RH',
    'LF',
    'LH',
  ].map((n) => [n, [0, 0, 0]]),
);

export const hurt = table(REST, [
  [0, REST],
  [
    0.08,
    {
      hip: [-0.1, -0.06, 0.02],
      Hull: [-7, 5, 5],
      ArmR: [-10, -8, 0],
      ArmL: [-10, 8, 0],
      Tail1: [-8, 0, 0],
      Tail2: [-8, 0, 0],
    },
  ],
  [0.24, { hip: [-0.07, -0.08, 0.02], Hull: [3, 2, -2] }],
  [0.5, REST],
]);
/** The stilts slide apart, the hull drops, the claws open for the last time. */
const SPLAY = { RF: [0.14, 0.02, 0.36], RH: [-0.18, 0.02, 0.36], LF: [0.14, 0.02, -0.36], LH: [-0.18, 0.02, -0.36] };
export const fall = table(REST, [
  [0, REST],
  [
    0.2,
    {
      hip: [-0.1, 0.12, 0],
      Hull: [-18, 0, 6],
      ArmR: [-24, -20, 0],
      ArmL: [-24, 20, 0],
      JawR: [-40, 0, 0],
      JawL: [-40, 0, 0],
      Tail1: [10, 0, 0],
      Tail2: [12, 0, 0],
      Tail3: [12, 0, 0],
    },
  ],
  [
    0.55,
    {
      ...SPLAY,
      hip: [0, -0.62, 0],
      Hull: [6, 0, -7],
      ArmR: [6, -8, 0],
      ArmL: [2, 8, 0],
      JawR: [10, 0, 0],
      JawL: [-10, 0, 0],
      Tail1: [-6, 0, 0],
      Tail2: [-4, 0, 0],
      Tail3: [-3, 0, 0],
    },
  ],
  [0.68, { hip: [0, -0.56, 0], Hull: [3, 0, -5] }],
  [0.85, { hip: [0, -0.62, 0], Hull: [5, 0, -9] }],
  [
    1.5,
    {
      ...SPLAY,
      hip: [0, -0.62, 0],
      Hull: [5, 0, -9],
      JawR: [-24, 0, 0],
      JawL: [-28, 0, 0],
      PalmR: [2, -8, 14],
      PalmL: [2, 8, -10],
    },
  ],
]);
