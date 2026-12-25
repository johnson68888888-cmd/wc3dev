// J2, the emperor whole: he does not hurry. Every blow starts in his feet and comes out of his wings.
import { table } from '../duty/keys.mjs';
import { living, neck, ramp, strain, tail } from './emperor-kit.mjs';
import { add, loopOf, once, step, swing, thud, twins } from './motion.mjs';
import { REST, wings } from './rest-emperor.mjs';
import { ascend, fall, hurt, SLEEP, SWAP, wake } from './rise-emperor.mjs';

const idle = table(
  REST,
  [
    [0, {}],
    [1.7, { ...neck(-4, 26), Chest: [-2, 6, 0], ...wings(8, -4, 12) }],
    [3.1, { handR: [0.5, 1.0, -0.5], HandR: [-26, 0, 0], ...neck(4, 12, 4) }],
    [3.8, { handR: [0.55, 1.1, -0.6], HandR: [-34, 30, 0], ...wings(2, -8, 2) }],
    [5.2, { ...neck(-2, -24), Chest: [-1, -6, 0], ...wings(6, -6, 9) }],
  ],
  7.2,
);
const GAIT = { stride: 5.4, duty: 0.63, lift: 0.75, land: 9, push: 20 };
const LOOP = 2.1;
function walk(t) {
  const u = t / LOOP;
  const [s, c] = [swing(u), swing(u, 0.25)];
  const fall = thud(u);
  return add(
    {
      ...REST,
      hip: [0.05, -0.32 - 0.16 * fall, 0.26 * swing(u, -0.03)],
      Hips: [4, 7 * c, -2 * s],
      Chest: [4 + 3 * fall, -12 * c, 2.6 * s],
      footR: step(u, GAIT, 0.02, -3),
      footL: step(u + 0.5, GAIT, -0.02, 3),
      handR: [0.2 - 1.1 * c, 0.1 + 0.3 * Math.abs(c), 0.1],
      handL: [0.2 + 1.1 * c, 0.1 + 0.3 * Math.abs(c), -0.1],
      ...neck(-7 - 2 * fall, 5 * c),
      ...wings(9 - 5 * fall, -10, 12 - 8 * fall),
    },
    Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [`Tail${i}`, [0, 2.6 * swing(u, -i * 0.07), 0]])),
  );
}
/** The thunder fist. `m` +1: the right one. It climbs behind his head, and the whole tower of him comes down on it. */
const FIST = 0.86;
function punch(m) {
  const [s, o] = m > 0 ? ['R', 'L'] : ['L', 'R'];
  const up = {
    hip: [-0.7, -0.1, 0.25 * m],
    Hips: [-6, -14 * m, 0],
    Chest: [-14, -28 * m, -6 * m],
    ...neck(6, 30 * m, 6),
    [`hand${s}`]: [-2.3, 4.1, -0.6 * m],
    [`Hand${s}`]: [-110, 0, 0],
    [`hand${o}`]: [1.9, 1.7, -0.6 * m],
    [`foot${o}`]: [1.3, 0, 0, 0, 0],
    [`foot${s}`]: [-0.9, 0, 0.2 * m, 0, -16 * m],
    ...wings(38, -22, 46),
    ...tail(4, -30 * m, 4),
  };
  const down = {
    hip: [1.5, -1.5, -0.1 * m],
    Hips: [30, 12 * m, 0],
    Chest: [34, 24 * m, 0],
    ...neck(-46, -20 * m, -16),
    [`hand${s}`]: [2.4, 1.3, -2.4 * m],
    [`Hand${s}`]: [-40, 0, 0],
    [`hand${o}`]: [-1.6, 1.4, 0.5 * m],
    [`foot${o}`]: [2.1, 0, 0, 0, 0],
    [`foot${s}`]: [-0.9, 0.12, 0.2 * m, -24, 0],
    ...wings(30, 16, 40),
    ...tail(-8, 26 * m, 0),
  };
  return table(REST, [
    [0, REST],
    [0.42, up],
    [0.72, { ...up, hip: [-0.85, -0.05, 0.28 * m], Chest: [-18, -34 * m, -7 * m], ...wings(46, -28, 56) }],
    [FIST, down],
    [1.12, { ...down, hip: [1.5, -1.62, -0.1 * m], ...wings(18, 22, 20) }],
    [1.8, REST],
  ]);
}
/** The wing blow: both wings go back until the chest is open, and come round like one door slammed. */
const CLAP = 1.12;
const clap = table(REST, [
  [0, REST],
  [
    0.55,
    {
      hip: [-0.5, -0.5, 0],
      Hips: [4, 0, 0],
      Chest: [-10, 0, 0],
      ...neck(8, 0, 8),
      ...wings(52, -52, 62),
      ...twins('hand', [-1.4, 0.6, 1.1]),
      footR: [-1.1, 0, 0.3, 0, -10],
      footL: [1.0, 0, -0.1, 0, 0],
      ...tail(8, 0, 8),
    },
  ],
  [
    0.96,
    {
      hip: [-0.8, -0.62, 0],
      Chest: [-20, 0, 0],
      ...neck(10, 0, 8),
      ...wings(60, -68, 74),
      ...twins('hand', [-1.9, 0.8, 1.3]),
    },
  ],
  [
    CLAP,
    {
      hip: [1.2, -1.0, 0],
      Hips: [16, 0, 0],
      Chest: [24, 0, 0],
      ...neck(-30, 0, -8),
      ...wings(34, 74, 52),
      ...twins('hand', [1.6, 0.9, -0.6]),
      ...tail(-2, 0, 0),
    },
  ],
  [1.36, { hip: [1.25, -1.05, 0], ...wings(28, 84, 40), Chest: [26, 0, 0] }],
  [1.7, { ...wings(22, 30, 24), footR: [-1.1, 0, 0.3, 0, -10], footL: [1.0, 0, -0.1, 0, 0] }],
  [2.35, REST],
]);
/** The breath: the neck draws back like a bow, and the fire is led across the field from his left to his right. */
const FIRE = [1.1, 2.5];
const inhale = {
  hip: [-0.6, -0.4, 0],
  Hips: [-4, 0, 0],
  Chest: [-16, 8, 0],
  ...neck(-34, 24, 34),
  ...wings(34, -30, 44),
  ...twins('hand', [-0.8, 0.2, 0.9]),
  footR: [-0.8, 0, 0.2, 0, -8],
  footL: [0.9, 0, 0, 0, 0],
};
const breathing = table(REST, [
  [0, REST],
  [0.6, inhale],
  [0.98, { ...inhale, hip: [-0.75, -0.44, 0], Chest: [-21, 12, 0], ...neck(-42, 40, 40), ...wings(42, -38, 54) }],
  [
    FIRE[0],
    {
      hip: [0.7, -0.75, 0],
      Hips: [12, 6, 0],
      Chest: [18, 16, 0],
      ...neck(12, 34, 12),
      ...wings(24, 6, 34),
      ...twins('hand', [-1.0, 0.9, 1.0]),
      ...tail(4, 14, 4),
    },
  ],
  [
    FIRE[1],
    {
      hip: [0.7, -0.75, 0],
      Hips: [12, -6, 0],
      Chest: [18, -16, 0],
      ...neck(12, -34, 12),
      ...wings(20, 2, 30),
      ...twins('hand', [-1.0, 0.9, 1.0]),
      footR: [-0.8, 0, 0.2, 0, -8],
      footL: [0.9, 0, 0, 0, 0],
      ...tail(4, -14, 4),
    },
  ],
  [2.8, { ...neck(-14, -30, 10), Chest: [4, -6, 0], ...wings(10, -6, 14) }],
  [3.4, REST],
]);
/** The great cannon. Claws in the ground, wings laid along it as rails, the heart open: he is the gun. */
const SHOT = 2.7;
const GUN = {
  hip: [0.3, -2.0, 0],
  Hips: [22, 0, 0],
  Chest: [16, 0, 0],
  ...neck(-46, 0, 10),
  ...wings(30, 72, 74),
  ...twins('hand', [1.5, -0.9, 1.3]),
  ...twins('foot', [-0.7, 0, 1.0, 0, 18]),
  ...tail(-14, 0, -4),
};
const cannon = table(REST, [
  [0, REST],
  [
    0.4,
    {
      hip: [-0.4, -0.4, 0],
      Chest: [-14, 0, 0],
      ...neck(-10, 0, 14),
      ...wings(56, -30, 70),
      ...twins('hand', [-0.6, 2.8, 1.4]),
    },
  ],
  [0.62, GUN],
  [1.6, { ...GUN, hip: [0.2, -2.1, 0], ...wings(33, 78, 80) }],
  [2.45, { ...GUN, hip: [0.05, -2.2, 0], Chest: [12, 0, 0], ...wings(36, 84, 86), ...neck(-54, 0, 12) }],
  [
    SHOT,
    {
      ...GUN,
      hip: [-0.9, -1.9, 0],
      Hips: [14, 0, 0],
      Chest: [8, 0, 0],
      ...wings(40, 58, 92),
      ...neck(-60, 0, 14),
    },
  ],
  [4.2, { ...GUN, hip: [-0.7, -1.95, 0], Hips: [16, 0, 0], Chest: [10, 0, 0], ...wings(36, 62, 86) }],
  [
    4.55,
    {
      ...GUN,
      hip: [0.2, -2.0, 0],
      Hips: [28, 0, 0],
      Chest: [22, 0, 0],
      ...neck(-20, 0, 0),
      ...wings(24, 30, 40),
    },
  ],
  [5.7, REST],
]);
export const emperor = [
  loopOf('Idle', 7.2, (t) => add(idle(t), living(t, 7.2, ['Wing']))),
  loopOf('Walk', LOOP, walk, { stride: GAIT.stride }),
  once('Attack', 1.8, punch(1), { hits: [FIST] }),
  once('AttackL', 1.8, punch(-1), { hits: [FIST] }),
  once('Clap', 2.35, clap, { hits: [CLAP] }),
  once('Breath', 3.4, breathing, { hits: Array.from({ length: 15 }, (_, i) => +(FIRE[0] + i * 0.1).toFixed(2)) }),
  once('Cannon', 5.7, (t) => add(cannon(t), strain(t, ramp(t, 0.9, 2.4) * (1 - ramp(t, 4.1, 4.4)))), { hits: [SHOT] }),
  // slow, deep breaths: the chest lifts, the head and the folded wings follow it late
  loopOf('Sleep', 6, (t) => {
    const [chest, late] = [swing(t / 6), swing(t / 6, -0.08)];
    const still = swing(0, -0.08);
    return add(SLEEP, {
      hip: [0, 0.16 * chest, 0],
      Chest: [-5 * chest, 0, 0],
      ...neck(-7 * (late - still), 3 * (late - still)),
      ...wings(6 * (late - still), -3 * (late - still), 5 * (late - still)),
    });
  }),
  once('Wake', 5, wake, { hits: [3.15] }),
  once('Ascend', 3.4, (t) => add(ascend(t), strain(t, ramp(t, 0.7, 1.8))), { hits: [SWAP] }),
  once('Hurt', 0.55, hurt),
  once('Death', 3, fall, {
    floor: true,
    limp: { down: 2.5, limbs: ['ArmR', 'ArmL', 'ThighR', 'ThighL', 'WingR1', 'WingL1', 'Tail3'] },
  }),
];
