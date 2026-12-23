// J3, the verdict of heaven: the same emperor with nothing left to hold back. He hangs on four wings and only touches
// the ground to break it.
import { table, wave } from '../duty/keys.mjs';
import { living, neck, ramp, strain, tail, wingsOf } from './emperor-kit.mjs';
import { born, END, ending, FLUNG, fall, hurt, LANDS } from './end-ascended.mjs';
import { add, loopOf, once, twins } from './motion.mjs';
import { AIR, LANDED, REST, wings } from './rest-ascended.mjs';

// J3, the verdict of heaven: the same emperor with nothing left to hold back. He hangs on four wings and only touches
// the ground to break it.

const idle = table(
  REST,
  [
    [0, {}],
    [1.5, { ...neck(-6, 24), ...wings(2, -8, 6, 10, -10, 12), Chest: [-3, 7, 0] }],
    [3, { ...neck(4, -20, 6), Chest: [-1, -8, 0], handR: [0.9, 1.2, -0.3], HandR: [-40, 0, 0] }],
    [4.2, { ...wings(-8, -16, -6, 2, -16, 2), handR: [0.7, 0.9, -0.2], HandR: [-20, 0, 0] }],
  ],
  6,
);
/** He does not walk any more. */
const GLIDE = {
  ...REST,
  ...AIR,
  hip: [0, 2.2, 0],
  Hips: [30, 0, 0],
  Chest: [8, 0, 0],
  ...neck(-24, 0, -4),
  ...twins('hand', [-1.0, 0.2, 0.7]),
  ...wings(6, -34, 0, 20, -40, 20),
  ...tail(-16, 0, -8),
};
const LOOP = 1.9;
const glide = (t) =>
  add(GLIDE, {
    hip: [0, 0.3 * wave(t, LOOP), 0],
    ...wingsOf('Wing', 16 * wave(t, LOOP, -0.25), 0, 14 * wave(t, LOOP, -0.36)),
    ...wingsOf('Low', 13 * wave(t, LOOP, -0.38), 0, 12 * wave(t, LOOP, -0.48)),
    Hips: [2 * wave(t, LOOP, -0.1), 0, 2.5 * wave(t, LOOP * 1)],
    ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [`Tail${i}`, [2 * wave(t, LOOP, -i * 0.09), 0, 0]])),
  });
/** The rending claw: a step out of the air and through whatever stands there. */
const RIP = 0.72;
function rip(m) {
  const [s, o] = m > 0 ? ['R', 'L'] : ['L', 'R'];
  const back = {
    hip: [-1.0, 0.5, 0.2 * m],
    Hips: [-6, -22 * m, 0],
    Chest: [-20, -38 * m, -8 * m],
    ...neck(8, 34 * m, 8),
    [`hand${s}`]: [-1.4, 5.4, 0.9 * m],
    [`Hand${s}`]: [-60, 0, 0],
    [`hand${o}`]: [2.4, 1.6, -0.2 * m],
    [`foot${o}`]: [1.5, 0, 0, 0, 0],
    [`foot${s}`]: [-1.2, 0, 0.2 * m, -10, -14 * m],
    ...wings(34, -44, 32, 44, -40, 48),
    ...tail(6, -34 * m, 0),
  };
  const out = {
    hip: [2.1, -2.7, -0.2 * m],
    Hips: [34, 20 * m, 0],
    Chest: [42, 34 * m, 8 * m],
    ...neck(-52, -32 * m, -12),
    [`hand${s}`]: [3.4, -2.2, -1.9 * m],
    [`Hand${s}`]: [20, 10 * m, 0],
    [`hand${o}`]: [-2.4, 2.0, 0.6 * m],
    [`foot${o}`]: [2.6, 0, 0, 0, 0],
    [`foot${s}`]: [-1.5, 0.2, 0.2 * m, -34, 0],
    ...wings(-16, 34, -14, -4, 28, 2),
    ...tail(-18, 34 * m, 0),
  };
  return table(REST, [
    [0, REST],
    // down into the legs, then up and back with the whole side of the body
    [0.18, { hip: [0.4, -1.5, 0], Chest: [16, 10 * m, 0], ...wings(-12, 10, -8) }],
    [0.48, back],
    [0.6, { ...back, hip: [-1.3, 0.7, 0.24 * m], Chest: [-26, -46 * m, -10 * m] }],
    [RIP, out],
    // it stays in the ground, and is dragged out of it
    [0.86, { ...out, hip: [2.2, -2.85, -0.2 * m], Chest: [45, 36 * m, 8 * m] }],
    [1.05, { ...out, hip: [1.5, -2.2, 0], Chest: [30, 14 * m, 0], [`hand${s}`]: [1.6, -1.2, -0.4 * m] }],
    [1.5, REST],
  ]);
}
/** The falling star: he is gone out of the picture, and comes back as what falls. */
const LEFT = 0.55;
const STRUCK = 2.5;
const HIGH = {
  ...REST,
  ...AIR,
  hip: [0, 44, 0],
  Hips: [70, 0, 0],
  Chest: [20, 0, 0],
  ...neck(-50),
  ...wings(-14, -74, -10, -4, -70, 0),
  handR: [2.4, 1.4, -1.6],
  handL: [-1.4, 0.4, -0.4],
};
const dive = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [0, -2.5, 0],
      Hips: [18, 0, 0],
      Chest: [26, 0, 0],
      ...neck(-34),
      ...wings(34, 10, 28, 48, 8, 52),
      ...twins('hand', [-1, 0.4, 1]),
    },
  ],
  [
    LEFT,
    {
      ...REST,
      ...AIR,
      hip: [0, 7, 0],
      Hips: [-8, 0, 0],
      Chest: [-14, 0, 0],
      ...neck(16),
      ...wings(-46, -6, -20, -30, -6, -14),
      ...twins('hand', [-0.8, -0.4, 0.2]),
    },
  ],
  [0.8, HIGH],
  [2.2, HIGH],
  [STRUCK, LANDED],
  [3.0, { ...LANDED, hip: [1.4, -2.64, 0], ...wings(24, -12, 16, 36, -12, 38) }],
  [3.5, { ...LANDED, hip: [1.0, -2.0, 0], Chest: [20, 12, 0], ...wings(18, -14, 10, 28, -14, 28) }],
  [4.2, REST],
]);
/** The verdict: all four wings give their light to one sword, and it comes down once. */
const DRAWN = 0.7;
const FALLS = 2.15;
const REARED = {
  ...REST,
  ...AIR,
  hip: [-0.4, 4.2, 0],
  Hips: [-6, 0, 0],
  Chest: [-18, 0, 0],
  ...neck(18, 0, 8),
  ...wings(26, -30, 24, 36, -28, 40),
  ...twins('hand', [0.4, 6.2, -2.6]),
};
const CLEFT = {
  ...REST,
  hip: [1.9, -2.0, 0],
  Hips: [24, 0, 0],
  Chest: [34, 0, 0],
  ...neck(-44, 0, -10),
  ...wings(4, 34, -4, 10, 28, 4),
  ...twins('hand', [3.4, -0.6, -2.7]),
  footL: [2.4, 0, -0.2, 0, 0],
  footR: [-1.5, 0.2, 0.3, -34, 0],
  ...tail(-16, 0, 0),
};
const verdict = table(REST, [
  [0, REST],
  [
    0.36,
    {
      hip: [0, -1.6, 0],
      Chest: [16, 0, 0],
      ...neck(6),
      ...wings(20, 30, 14, 34, 26, 34),
      ...twins('hand', [1.2, 0.8, -2.2]),
    },
  ],
  [DRAWN, { ...REARED, hip: [0, 2.2, 0], ...twins('hand', [1.6, 2.6, -2.6]), Chest: [2, 0, 0] }],
  [1.5, REARED],
  [
    1.98,
    {
      ...REARED,
      hip: [-1.0, 5, 0],
      Hips: [-12, 0, 0],
      Chest: [-28, 0, 0],
      ...twins('hand', [-0.6, 6.4, -2.6]),
      ...wings(34, -40, 32, 44, -36, 50),
    },
  ],
  [FALLS, CLEFT],
  [2.75, { ...CLEFT, hip: [2.0, -2.2, 0], Chest: [38, 0, 0] }],
  [3.2, { ...CLEFT, hip: [1.2, -1.4, 0], Chest: [18, 0, 0], ...twins('hand', [2, 0.4, -0.6]), ...wings(14, -6, 10) }],
  [3.9, REST],
]);
/** Gravity turned over: he lifts the field in his open hands, holds it, and drives it back into the ground. */
const LIFT = 0.8;
const DOWN = 2.75;
const HELD = {
  ...REST,
  ...AIR,
  hip: [0, 3.6, 0],
  Chest: [-16, 0, 0],
  ...neck(-4, 0, 14),
  ...wings(24, -22, 20, 34, -22, 36),
  ...twins('hand', [1.6, 3.4, 2.2]),
  ...twins('Hand', [-60, 0, 0]),
};
const invert = table(REST, [
  [0, REST],
  [
    0.5,
    {
      hip: [0.3, -2.3, 0],
      Hips: [16, 0, 0],
      Chest: [28, 0, 0],
      ...neck(-30),
      ...twins('hand', [1.8, -1.8, 1.2]),
      ...wings(-20, 10, -10, -8, 8, 0),
    },
  ],
  [
    LIFT,
    {
      hip: [0.2, -1.7, 0],
      Hips: [10, 0, 0],
      Chest: [18, 0, 0],
      ...neck(-22),
      ...twins('hand', [2.2, -0.6, 1.6]),
      ...twins('Hand', [-50, 0, 0]),
      ...wings(-10, 0, -4),
    },
  ],
  [1.9, HELD],
  [2.35, { ...HELD, hip: [0, 4.1, 0], ...twins('hand', [1.4, 4.2, 2.0]) }],
  [
    2.55,
    {
      ...HELD,
      hip: [-0.5, 4.9, 0],
      Chest: [-28, 0, 0],
      ...twins('hand', [-0.2, 6, 1.0]),
      ...twins('Hand', [0, 0, 0]),
      ...wings(40, -34, 36, 50, -30, 54),
    },
  ],
  [
    DOWN,
    {
      hip: [1.0, -2.6, 0],
      Hips: [22, 0, 0],
      Chest: [40, 0, 0],
      ...neck(-50, 0, -8),
      ...twins('hand', [2.4, -2.6, 0.4]),
      ...twins('foot', [0, 0, 0.6, 0, 10]),
      ...wings(-30, 24, -20, -16, 20, -6),
    },
  ],
  [
    3.2,
    {
      hip: [1.0, -2.75, 0],
      Hips: [22, 0, 0],
      Chest: [43, 0, 0],
      ...neck(-50, 0, -8),
      ...twins('hand', [2.4, -2.7, 0.4]),
      ...twins('foot', [0, 0, 0.6, 0, 10]),
      ...wings(-10, 10, 0, 4, 8, 10),
    },
  ],
  [4.1, REST],
]);
export const ascended = [
  loopOf('Idle', 6, (t) => add(idle(t), living(t, 6, ['Wing', 'Low']))),
  loopOf('Walk', LOOP, glide, { stride: LOOP * 6.4 }),
  once('Attack', 1.5, rip(1), { hits: [RIP] }),
  once('AttackL', 1.5, rip(-1), { hits: [RIP] }),
  once('Dive', 4.2, dive, { hits: [LEFT, STRUCK] }),
  once('Verdict', 3.9, (t) => add(verdict(t), strain(t, ramp(t, 1.1, 1.95) * (t < 2) * 1.3)), { hits: [DRAWN, FALLS] }),
  once('Invert', 4.1, (t) => add(invert(t), strain(t, ramp(t, LIFT, 2.4) * (t < 2.6))), { hits: [LIFT, DOWN] }),
  once('End', END.seconds, ending, {
    hits: [END.night, END.still, END.press, END.land, END.burst],
  }),
  once('Born', 3.6, (t) => add(born(t), strain(t, ramp(t, 0, 0.8) * (t < FLUNG))), { hits: [FLUNG, LANDS] }),
  once('Hurt', 0.5, hurt),
  once('Death', 3.2, fall, {
    floor: true,
    limp: { down: 2.7, limbs: ['ArmR', 'ArmL', 'ThighR', 'ThighL', 'WingR1', 'WingL1', 'LowR1', 'LowL1', 'Tail3'] },
  }),
];
