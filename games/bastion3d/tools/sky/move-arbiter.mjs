// U06, the winged arbiter: never hurries, never misses. He stands like a judge, glides to the accused, and cuts once.
import { table, wave } from '../duty/keys.mjs';
import { add, loopOf, once, pair, twins } from './motion.mjs';

/** `up` lifts the wings, `ahead` brings them forward, `fan` spreads the upper blades from the lower ones. */
const wings = (up, ahead = 0, fan = 0) => ({
  ...pair('Wing', [0, ahead, -up], '1'),
  ...pair('Wing', [0, ahead * 0.3, -up * 0.3 - fan], '2'),
  ...pair('Wing', [0, ahead * 0.3, -up * 0.3 + fan], '3'),
});
const REST = {
  hip: [0, -0.03, 0],
  Hips: [0, 0, 0],
  Chest: [0, 0, 0],
  Head: [0, 0, 0],
  HandR: [0, 0, 0],
  HandL: [0, 0, 0],
  ...twins('hand', [0.12, 0.1, 0.06]),
  ...twins('foot', [0, 0, 0, 0, 0]),
  ...wings(-8, -10, -4),
  loose: [0],
};
const idle = table(
  REST,
  [
    [0, {}],
    [1.4, { Head: [2, 24, 0], ...wings(0, -4, 6) }],
    [2.0, { Head: [2, 22, 0], handR: [0.42, 0.5, -0.05], HandR: [-30, 0, 0] }],
    [2.7, { handR: [0.4, 0.46, -0.05], HandR: [-20, 30, 0] }],
    [3.6, { Head: [0, -20, 0], ...wings(-10, -14, -4) }],
  ],
  4.8,
);
/** Off the ground, wings back, the feet trailing. */
const GLIDE = {
  ...REST,
  hip: [0, 0.55, 0],
  Hips: [30, 0, 0],
  Chest: [8, 0, 0],
  Head: [-32, 0, 0],
  handR: [-0.35, 0.18, 0.2],
  handL: [-0.35, 0.18, -0.2],
  footR: [-0.28, 0.28, 0, -46, 0],
  footL: [-0.12, 0.4, 0, -46, 0],
  loose: [0.55],
  ...wings(-2, -34, 8),
};
const glide = (t) =>
  add(GLIDE, {
    hip: [0, 0.07 * wave(t, 1.2), 0.03 * wave(t, 2.4)],
    Hips: [1.5 * wave(t, 1.2), 0, 2 * wave(t, 2.4)],
    ...pair('Wing', [0, 0, -5 * wave(t, 1.2, 0.1)], '1'),
    ...pair('Wing', [0, 0, -5 * wave(t, 1.2)], '2'),
  });
/** A blade of light in the hand: `m` +1 cuts from his right shoulder down to the left. */
const HIT = 0.5;
function cut(m) {
  const [s, o] = m > 0 ? ['R', 'L'] : ['L', 'R'];
  const drawn = {
    hip: [-0.16, 0.1, 0.04 * m],
    Hips: [-2, -20 * m, 0],
    Chest: [-6, -34 * m, -6 * m],
    Head: [2, 48 * m, 0],
    [`hand${s}`]: [-0.18, 1.25, 0.32 * m],
    [`Hand${s}`]: [-130, 0, 0],
    [`hand${o}`]: [0.55, 0.62, 0.05 * m],
    [`foot${o}`]: [0.22, 0, 0, 0, 0],
    [`foot${s}`]: [-0.2, 0.1, 0, -20, 0],
    ...wings(20, -20, 14),
  };
  const through = {
    hip: [0.34, -0.22, -0.04 * m],
    Hips: [14, 24 * m, 0],
    Chest: [22, 38 * m, 8 * m],
    Head: [-22, -48 * m, 0],
    [`hand${s}`]: [0.72, 0.12, -0.72 * m],
    [`Hand${s}`]: [-40, 40 * m, 0],
    [`hand${o}`]: [-0.42, 0.5, -0.3 * m],
    [`foot${o}`]: [0.52, 0, 0, 0, 0],
    [`foot${s}`]: [-0.36, 0.08, 0, -26, 0],
    ...wings(-18, 24, -4),
  };
  return table(REST, [
    [0, REST],
    [0.26, drawn],
    [0.42, { ...drawn, hip: [-0.2, 0.12, 0.05 * m], Chest: [-8, -40 * m, -7 * m] }],
    [HIT, through],
    [0.68, { ...through, Chest: [23, 44 * m, 9 * m] }],
    [1.05, REST],
  ]);
}
/** The skill. He rises on spread wings while blades of light leave them, points out the condemned, folds, and is
 *  through them before the blades fall. */
const VERDICT = 1.45;
const DASH = 1.95;
const RISEN = {
  ...REST,
  hip: [0, 1.9, 0],
  Hips: [-6, 0, 0],
  Chest: [-12, 0, 0],
  Head: [16, 0, 0],
  ...twins('hand', [0.1, 0.62, 0.62]),
  footR: [-0.05, -0.12, -0.05, -40, 0],
  footL: [0.08, 0.08, 0.05, -40, 0],
  loose: [1],
  ...wings(34, 6, 22),
};
const LANCE = {
  ...GLIDE,
  hip: [0.3, 0.5, 0],
  Hips: [52, 0, 0],
  Chest: [12, 0, 0],
  Head: [-52, 0, 0],
  handR: [0.9, 1.0, -0.2],
  HandR: [-90, 0, 0],
  handL: [-0.4, 0.3, -0.25],
  loose: [0.85],
  ...wings(-6, -62, -6),
};
const verdict = table(REST, [
  [0, REST],
  [
    0.24,
    {
      hip: [0, -0.4, 0],
      Hips: [14, 0, 0],
      Chest: [18, 0, 0],
      ...wings(-26, 40, -6),
      ...twins('hand', [0.3, 0.15, -0.15]),
    },
  ],
  [0.5, { ...RISEN, hip: [0, 1.5, 0] }],
  [1.05, RISEN],
  [1.3, { ...RISEN, handR: [0.1, 1.42, 0.05], HandR: [-150, 0, 0], ...wings(42, 12, 26), hip: [0, 2.05, 0] }],
  [
    VERDICT,
    {
      ...RISEN,
      handR: [0.95, 0.8, -0.1],
      HandR: [-80, 0, 0],
      Chest: [12, 18, 0],
      hip: [0.1, 1.95, 0],
      ...wings(20, 26, 16),
    },
  ],
  [1.7, { ...LANCE, hip: [-0.3, 1.5, 0], handR: [-0.3, 0.9, 0.3], Chest: [4, -34, 0], ...wings(26, -46, 0) }],
  [1.82, LANCE],
  [DASH, { ...LANCE, handR: [0.6, 0.4, -0.7], Chest: [18, 30, 0] }],
  [
    2.12,
    {
      ...REST,
      hip: [0.2, -0.5, 0],
      Hips: [16, 14, 0],
      Chest: [20, 22, 0],
      Head: [-24, -30, 0],
      handR: [0.1, 0.35, 0.6],
      handL: [0.5, -0.1, -0.1],
      footR: [-0.5, 0.1, 0, -30, 0],
      footL: [0.45, 0, 0, 0, 0],
      ...wings(24, 30, 14),
    },
  ],
  [2.45, { hip: [0.18, -0.46, 0], footR: [-0.45, 0.1, 0, -30, 0], footL: [0.42, 0, 0, 0, 0], ...wings(14, 16, 8) }],
  [3, REST],
]);
const hurt = table(REST, [
  [0, REST],
  [
    0.09,
    { hip: [-0.18, -0.06, 0], Chest: [-14, 16, 0], Head: [10, -8, 0], ...wings(14, 30, 4), handR: [0.2, 0.4, 0.2] },
  ],
  [0.4, REST],
]);
const fall = table(REST, [
  [0, REST],
  [0.2, { hip: [-0.12, 0, 0], Chest: [-22, 0, 0], Head: [-12, 0, 0], ...wings(26, -10, 14) }],
  [
    0.65,
    {
      hip: [0.05, -0.95, 0],
      Chest: [22, 0, 0],
      Head: [26, 0, 0],
      footR: [-0.6, 0.12, 0, -60, 0],
      footL: [0.25, 0, 0, 0, 0],
      ...wings(-34, 20, -4),
    },
  ],
  [
    1.05,
    {
      hip: [0.05, -1, 0],
      Chest: [26, 0, 0],
      Head: [30, 0, 0],
      handR: [0.6, 0.1, 0.1],
      loose: [0],
      ...wings(-40, 24, -6),
    },
  ],
  [
    1.5,
    {
      hip: [0.6, -1.7, 0],
      Hips: [84, 8, 0],
      Chest: [4, 0, 0],
      Head: [-10, 24, 0],
      ...twins('hand', [0.2, 0.5, 0.4]),
      ...twins('foot', [0, 0, 0, -40, 0]),
      loose: [1],
      ...wings(-20, -10, 10),
    },
  ],
]);
export const arbiter = [
  loopOf('Idle', 4.8, (t) =>
    add(idle(t), {
      Chest: [-1.2 * wave(t, 2.4), 0, 0],
      hip: [0, 0.01 * wave(t, 2.4), 0],
      ...pair('Wing', [0, 0, 1.6 * wave(t, 2.4)], '1'),
    }),
  ),
  loopOf('Walk', 2.4, glide, { stride: 9.6 }),
  once('Attack', 1.05, cut(1), { hits: [HIT] }),
  once('AttackL', 1.05, cut(-1), { hits: [HIT] }),
  once('Skill', 3, verdict, { hits: [VERDICT, DASH] }),
  once('Hurt', 0.4, hurt),
  once('Death', 1.7, fall, { floor: true }),
];
