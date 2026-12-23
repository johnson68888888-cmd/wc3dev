// U01, the pale guard: a wall that hits. The fist is the last thing to leave and the first to stop.
import { table, wave } from '../duty/keys.mjs';
import { add, loopOf, once, pair, step, swing, thud, twins } from './motion.mjs';

const REST = {
  hip: [0, -0.09, 0],
  Hips: [0, 0, 0],
  Chest: [3, 0, 0],
  Head: [0, 0, 0],
  HandR: [0, 0, 0],
  HandL: [0, 0, 0],
  handR: [0.32, 0.2, 0.06],
  handL: [0.32, 0.2, -0.06],
  ...twins('foot', [0, 0, 0.1, 0, 8]),
};
const idle = table(
  REST,
  [
    [0, {}],
    [1.3, { Head: [0, 26, 0], Chest: [3, 5, 0], hip: [0, -0.1, -0.03] }],
    [2.6, { handR: [0.5, 0.5, -0.1], HandR: [-20, 0, 0] }],
    [2.9, { handR: [0.44, 0.42, -0.12] }],
    [3.7, { Head: [0, -22, 0], Chest: [3, -4, 0], hip: [0, -0.1, 0.03] }],
  ],
  4.8,
);
const GAIT = { stride: 1.9, duty: 0.62, lift: 0.2, land: 8, push: 14 };
const LOOP = 0.95;
function walk(t) {
  const u = t / LOOP;
  const [s, c] = [swing(u), swing(u, 0.25)];
  return {
    ...REST,
    hip: [0.02, -0.12 - 0.07 * thud(u), 0.07 * swing(u, -0.03)],
    Hips: [3, 9 * c, -2.5 * s],
    Chest: [6 + 4 * thud(u), -17 * c, 3 * s],
    Head: [-6, 8 * c, 0],
    footR: step(u, GAIT, 0.04, -5),
    footL: step(u + 0.5, GAIT, -0.04, 5),
    handR: [0.3 - 0.42 * c, 0.22 + 0.1 * Math.abs(c), 0.08],
    handL: [0.3 + 0.42 * c, 0.22 + 0.1 * Math.abs(c), -0.08],
  };
}
/** `m`: +1 the right fist. Down on the back leg, the hip fires first, the fist arrives with the whole trunk. */
const HIT = 0.62;
function punch(m) {
  const [s, o] = m > 0 ? ['R', 'L'] : ['L', 'R'];
  const back = {
    hip: [-0.24, -0.2, 0.08 * m],
    Hips: [0, -26 * m, 0],
    Chest: [2, -34 * m, 0],
    Head: [0, 46 * m, 0],
    [`hand${s}`]: [-0.35, 0.62, 0.3 * m],
    [`hand${o}`]: [0.75, 0.8, 0.12 * m],
    [`Hand${s}`]: [-60, 0, 0],
    [`foot${o}`]: [0.34, 0, -0.06 * m, 0, 0],
    [`foot${s}`]: [-0.3, 0, 0.14 * m, 0, -24 * m],
  };
  const out = {
    hip: [0.34, -0.26, -0.04 * m],
    Hips: [8, 30 * m, 0],
    Chest: [14, 40 * m, 0],
    Head: [-10, -54 * m, 0],
    [`hand${s}`]: [1.08, 0.92, -0.42 * m],
    [`hand${o}`]: [0.1, 0.5, 0.06 * m],
    [`Hand${s}`]: [-82, 0, 0],
    [`foot${o}`]: [0.42, 0, -0.06 * m, 0, 0],
    [`foot${s}`]: [-0.3, 0.06, 0.14 * m, -22, 10 * m],
  };
  return table(REST, [
    [0, REST],
    [0.3, back],
    [0.5, { ...back, hip: [-0.3, -0.24, 0.1 * m], Chest: [0, -40 * m, 0] }],
    [HIT, out],
    [HIT + 0.16, { ...out, hip: [0.36, -0.28, -0.04 * m], Chest: [15, 43 * m, 0] }],
    [1.02, add(REST, { hip: [0.08, -0.05, 0], [`foot${o}`]: [0.12, 0, 0, 0, 0], Chest: [2, 8 * m, 0] })],
    [1.3, REST],
  ]);
}
/** The skill: both fists drawn back to the hips while the ground cracks, a leap, and the earth is struck with both. */
const SLAM = 1.12;
const COIL = {
  hip: [-0.2, -0.42, 0],
  Hips: [10, 0, 0],
  Chest: [22, 0, 0],
  Head: [-26, 0, 0],
  ...twins('hand', [-0.42, 0.5, 0.26]),
  ...pair('Hand', [-60, 0, 0]),
};
const HIGH = {
  hip: [0.1, 0.75, 0],
  Hips: [-10, 0, 0],
  Chest: [-24, 0, 0],
  Head: [6, 0, 0],
  ...twins('hand', [0.35, 1.95, -0.32]),
  ...pair('Hand', [-100, 0, 0]),
  ...twins('foot', [-0.15, 0.62, 0.12, -30, 8]),
};
const DOWN = {
  hip: [0.3, -0.52, 0],
  Hips: [26, 0, 0],
  Chest: [44, 0, 0],
  Head: [-48, 0, 0],
  ...twins('hand', [0.95, 0.35, -0.24]),
  ...pair('Hand', [-30, 0, 0]),
  footR: [0.5, 0, 0.2, 0, -14],
  footL: [-0.35, 0, -0.18, 0, 14],
};
const slam = table(REST, [
  [0, REST],
  [0.34, COIL],
  [0.72, { ...COIL, hip: [-0.24, -0.48, 0], Chest: [26, 0, 0] }],
  [0.94, HIGH],
  [1.02, { ...HIGH, hip: [0.16, 0.78, 0] }],
  [SLAM, DOWN],
  [SLAM + 0.3, { ...DOWN, hip: [0.3, -0.55, 0], Chest: [46, 0, 0] }],
  [1.85, REST],
]);
const hurt = table(REST, [
  [0, REST],
  [0.09, { hip: [-0.14, -0.14, 0.03], Chest: [-14, 14, 4], Head: [12, -10, 0], handR: [0.1, 0.35, 0.2] }],
  [0.42, REST],
]);
const fall = table(REST, [
  [0, REST],
  [0.18, { hip: [-0.16, -0.12, 0], Chest: [-18, 10, 0], Head: [16, 0, 0] }],
  [
    0.6,
    {
      hip: [0.05, -0.62, 0.05],
      Chest: [20, 6, 4],
      Head: [22, 0, 0],
      handR: [0.6, 0.1, 0.1],
      handL: [0.2, 0.1, -0.15],
      footR: [-0.55, 0.16, 0.12, -48, 0],
      footL: [0.2, 0, -0.1, 0, 0],
    },
  ],
  [0.95, { hip: [0.08, -0.66, 0.05], Hips: [6, 0, 0], Chest: [26, 0, 0], Head: [28, 0, 0], loose: [0] }],
  [
    1.4,
    {
      hip: [0.75, -1.2, 0],
      Hips: [82, 6, 4],
      Chest: [6, 0, 0],
      Head: [-14, 20, 0],
      ...twins('hand', [0.2, 0.6, 0.5]),
      ...twins('foot', [0, 0, 0, -30, 0]),
      loose: [1],
    },
  ],
]);
export const guard = [
  loopOf('Idle', 4.8, (t) => add(idle(t), { hip: [0, 0.012 * wave(t, 2.4), 0], Chest: [wave(t, 2.4), 0, 0] })),
  loopOf('Walk', LOOP, walk, { stride: GAIT.stride }),
  once('Attack', 1.3, punch(1), { hits: [HIT] }),
  once('AttackL', 1.3, punch(-1), { hits: [HIT] }),
  once('Skill', 1.85, slam, { hits: [SLAM] }),
  once('Hurt', 0.42, hurt),
  once('Death', 1.6, fall, { floor: true }),
];
