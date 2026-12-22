// C2, the black reef's pincer: the hull hangs level between four stilts, the claws take turns, the fan steers.
import { tread } from '../duty/biped.mjs';
import { plus, TAU, table, wave } from '../duty/keys.mjs';
import { clawBody } from './claw-body.mjs';
import { fall, hurt, REST } from './claw-fall.mjs';

const LOOP = 4.8;
/** The abdomen lifts and swings in a wave from the hull to the fan. */
const sweep = (t, loop, much, rise = 0) =>
  Object.fromEntries(
    [1, 2, 3, 4].map((i) => [
      `Tail${i}`,
      [rise + 0.5 * much * wave(t, loop / 2, -i * 0.09), much * wave(t, loop, -i * 0.11), 0],
    ]),
  );
const fan = (t, loop, much) => ({
  Fan: [2 * much * wave(t, loop / 2, -0.4), 0, 0],
  FanR: [0, 8 * much * wave(t, loop / 2, -0.5), 0],
  FanL: [0, -8 * much * wave(t, loop / 2, -0.5), 0],
});
const idle = table(
  REST,
  [
    [0, { JawR: [10, 0, 0] }],
    [0.5, { JawR: [-14, 0, 0], PalmR: [-4, -4, 0] }],
    [0.66, { JawR: [12, 0, 0] }],
    [2.0, { hip: [0, -0.03, 0.02], Hull: [0, 6, 0], ArmL: [0, 4, 0], JawL: [8, 0, 0] }],
    [2.6, { JawL: [-16, 0, 0], PalmL: [-5, 5, 0] }],
    [2.75, { JawL: [10, 0, 0] }],
    [3.8, { hip: [0, -0.02, -0.02], Hull: [0, -5, 0] }],
  ],
  LOOP,
);

const STEP = { stride: 0.66, duty: 0.58, lift: 0.13 };
const walkLoop = 0.5;
function walk(t) {
  const u = t / walkLoop;
  const foot = (shift) => {
    const [x, y] = tread(u + shift, STEP);
    return [x, y, 0];
  };
  return {
    ...REST,
    ...sweep(t, walkLoop, 4, 2),
    hip: [0, 0.012 * Math.sin(u * TAU * 2), 0.012 * Math.sin(u * TAU)],
    Hull: [0.8 * Math.sin(u * TAU * 2 + 0.5), 1.5 * Math.sin(u * TAU), 1.6 * Math.sin(u * TAU)],
    ArmR: [-3 + 2 * Math.sin(u * TAU), 6, 0],
    ArmL: [-3 - 2 * Math.sin(u * TAU), -6, 0],
    JawR: [8, 0, 0],
    JawL: [8, 0, 0],
    RF: foot(0),
    LH: foot(0.03),
    LF: foot(0.5),
    RH: foot(0.53),
  };
}

/** One claw: drawn back and wide open, out at full stretch, shut on the prey, wrenched home. `m`: +1 the right one. */
const NIP = 0.9;
function nip(m) {
  const [s, o] = m > 0 ? ['R', 'L'] : ['L', 'R'];
  const open = {
    [`Arm${s}`]: [-8, -26 * m, 0],
    [`Fore${s}`]: [-6, -14 * m, 0],
    [`Palm${s}`]: [-16, 24 * m, 0],
    [`Jaw${s}`]: [-46, 0, 0],
    [`Grip${s}`]: [16, 0, 0],
  };
  const out = { [`Arm${s}`]: [2, 42 * m, 0], [`Fore${s}`]: [-6, 24 * m, 0], [`Palm${s}`]: [-8, -44 * m, 0] };
  return table(REST, [
    [0, REST],
    [
      0.5,
      {
        ...open,
        hip: [-0.2, -0.05, 0],
        Hull: [-4, -10 * m, 0],
        [`Arm${o}`]: [0, 8 * -m, 0],
        Tail1: [6, 4 * m, 0],
        Tail2: [6, 5 * m, 0],
      },
    ],
    [0.74, { ...open, hip: [-0.25, -0.07, 0], Hull: [-6, -13 * m, 0] }],
    [
      0.86,
      {
        ...out,
        hip: [0.3, -0.03, 0],
        Hull: [3, 12 * m, 0],
        [`Jaw${s}`]: [-44, 0, 0],
        [`Grip${s}`]: [14, 0, 0],
        Tail1: [-6, -4 * m, 0],
        Tail2: [-7, -5 * m, 0],
      },
    ],
    [NIP, { ...out, hip: [0.34, -0.04, 0], Hull: [4, 13 * m, 0], [`Jaw${s}`]: [16, 0, 0], [`Grip${s}`]: [-8, 0, 0] }],
    [NIP + 0.13, { ...out, hip: [0.33, -0.05, 0], [`Jaw${s}`]: [18, 0, 0], [`Palm${s}`]: [-8, -40 * m, 14 * m] }],
    [
      1.22,
      {
        hip: [0.05, -0.05, 0],
        Hull: [-3, -6 * m, 0],
        [`Arm${s}`]: [-10, -8 * m, 0],
        [`Fore${s}`]: [-6, 0, 0],
        [`Palm${s}`]: [-14, 0, 10 * m],
        [`Jaw${s}`]: [14, 0, 0],
      },
    ],
    [1.6, REST],
  ]);
}
/** Both claws lock wide, the legs fire together, and the teeth meet. */
const SHEAR = 1.2;
const both = (f) => ({ ...f('R', 1), ...f('L', -1) });
const LOCKED = both((s, m) => ({
  [`Arm${s}`]: [-14, -34 * m, 0],
  [`Fore${s}`]: [-10, -12 * m, 0],
  [`Palm${s}`]: [-18, 30 * m, 0],
  [`Jaw${s}`]: [-54, 0, 0],
  [`Grip${s}`]: [20, 0, 0],
}));
const SHUT = both((s, m) => ({
  [`Arm${s}`]: [-8, 34 * m, 0],
  [`Fore${s}`]: [-8, 26 * m, 0],
  [`Palm${s}`]: [-22, -30 * m, 0],
  [`Jaw${s}`]: [18, 0, 0],
  [`Grip${s}`]: [-10, 0, 0],
}));
const shear = table(REST, [
  [0, REST],
  [
    0.55,
    {
      ...LOCKED,
      hip: [-0.24, -0.1, 0],
      Hull: [-7, 0, 0],
      Tail1: [12, 0, 0],
      Tail2: [11, 0, 0],
      Tail3: [10, 0, 0],
      Tail4: [10, 0, 0],
      FanR: [0, -18, 0],
      FanL: [0, 18, 0],
      RF: [0.05, 0, 0.05],
      LF: [0.05, 0, -0.05],
    },
  ],
  [
    0.95,
    {
      ...LOCKED,
      hip: [-0.32, -0.13, 0],
      Hull: [-9, 0, 0],
      Tail1: [15, 0, 0],
      Tail2: [13, 0, 0],
      Tail3: [12, 0, 0],
      Tail4: [12, 0, 0],
    },
  ],
  [
    1.1,
    {
      ...LOCKED,
      hip: [0.22, 0.06, 0],
      Hull: [2, 0, 0],
      ...both((s, m) => ({
        [`Arm${s}`]: [-8, 22 * m, 0],
        [`Fore${s}`]: [-6, 16 * m, 0],
        [`Palm${s}`]: [-10, -16 * m, 0],
      })),
      Tail1: [-10, 0, 0],
      Tail2: [-10, 0, 0],
      Tail3: [-8, 0, 0],
      RF: [0.18, 0.1, 0],
      LF: [0.18, 0.1, 0],
      RH: [-0.16, 0, 0],
      LH: [-0.16, 0, 0],
    },
  ],
  [SHEAR, { ...SHUT, hip: [0.36, -0.06, 0], Hull: [7, 0, 0], RF: [0.2, 0, 0], LF: [0.2, 0, 0] }],
  [
    SHEAR + 0.16,
    {
      ...SHUT,
      hip: [0.35, -0.08, 0],
      Hull: [6, 0, 5],
      RF: [0.2, 0, 0],
      LF: [0.2, 0, 0],
      RH: [-0.16, 0, 0],
      LH: [-0.16, 0, 0],
      Tail3: [6, 0, 0],
    },
  ],
  [
    1.6,
    {
      ...both((s, m) => ({ [`Arm${s}`]: [-8, -4 * m, 0], [`Palm${s}`]: [-10, 0, 0], [`Jaw${s}`]: [8, 0, 0] })),
      hip: [0.05, -0.04, 0],
      Hull: [-3, 0, 0],
      RF: [0.08, 0.06, 0],
      LF: [0.04, 0, 0],
      RH: [-0.06, 0, 0],
      LH: [-0.04, 0.05, 0],
    },
  ],
  [2.1, REST],
]);
export const claw = {
  ...clawBody,
  clips: [
    {
      name: 'Idle',
      seconds: LOOP,
      loop: true,
      key: (t) => plus({ ...idle(t), ...sweep(t, LOOP, 3), ...fan(t, LOOP, 1) }, { hip: [0, 0.012 * wave(t, 2.4), 0] }),
    },
    { name: 'Walk', seconds: walkLoop, loop: true, stride: STEP.stride, key: walk },
    { name: 'Attack', seconds: 1.6, loop: false, hits: [NIP], key: nip(1) },
    { name: 'AttackL', seconds: 1.6, loop: false, hits: [NIP], key: nip(-1) },
    { name: 'Shear', seconds: 2.1, loop: false, hits: [SHEAR], key: shear },
    { name: 'Hurt', seconds: 0.5, loop: false, key: hurt },
    { name: 'Death', seconds: 1.5, loop: false, floor: true, limp: { down: 0.6, limbs: ['ArmR', 'ArmL'] }, key: fall },
  ],
};
