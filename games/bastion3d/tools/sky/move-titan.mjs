// U07, the mountain titan: four pillars and two arms. The legs carry, the trunk turns, and the fists fall like towers.
import { table, wave } from '../duty/keys.mjs';
import { add, loopOf, once, pair, swing, twins } from './motion.mjs';

const LEGS = ['FR', 'FL', 'BR', 'BL'];
const feet = (f) => Object.fromEntries(LEGS.map((n) => [n, f(n)]));
const REST = {
  hip: [0, -0.1, 0],
  Hips: [0, 0, 0],
  Chest: [0, 0, 0],
  Head: [0, 0, 0],
  HandR: [0, 0, 0],
  HandL: [0, 0, 0],
  ...twins('hand', [0.35, 0.35, 0.05]),
  ...feet(() => [0, 0, 0, 0, 0]),
};
const idle = table(
  REST,
  [
    [0, {}],
    [1.5, { Head: [0, 24, 0], Chest: [2, 9, 0], hip: [0, -0.13, -0.06] }],
    [2.6, { handR: [0.9, 0.95, -0.2], HandR: [-26, 0, 0], Chest: [4, 4, 0] }],
    [2.9, { handR: [0.84, 0.85, -0.22], HandR: [-10, 0, 0] }],
    [4.2, { Head: [0, -24, 0], Chest: [2, -9, 0], hip: [0, -0.13, 0.06] }],
  ],
  5.6,
);
/** Four separate beats. A leg is drawn up slowly, hangs over its place, and is dropped: the ground stops it. */
const LOOP = 2.3;
const GAIT = { stride: 2.9, duty: 0.76, lift: 0.62, drop: 0.8 };
const BEAT = { BR: 0, FR: 0.25, BL: 0.5, FL: 0.75 };
const ease = (v) => v * v * (3 - 2 * v);
function stomp(u) {
  const { stride, duty, lift, drop } = GAIT;
  const s = u - Math.floor(u);
  const reach = stride * duty;
  if (s < duty) return [reach * (0.5 - s / duty), 0, 0, -14 * Math.max(0, s / duty - 0.8) * 5, 0];
  const w = (s - duty) / (1 - duty);
  // over its place it no longer moves on the ground, so it falls straight down
  const over = reach / 2 + stride * (1 - duty) * (1 - Math.max(w, drop));
  const x = w > drop ? over : -reach / 2 + (over + reach / 2) * ease(w / drop);
  const up = w < drop ? ease(Math.min(1, w / 0.62)) : 1 - ((w - drop) / (1 - drop)) ** 2;
  return [x, lift * up, 0, w < 0.3 ? -14 * (1 - w / 0.3) : 9 * Math.sin(Math.PI * Math.min(1, w / drop)), 0];
}
/** The blow of a landing run through the body: down hard, up again slower, `late` of a round after the foot. */
const jolt = (u, late = 0) => {
  const v = ((((u - late) * 4) % 1) + 1) % 1;
  return Math.exp(-v * 5) * Math.min(1, v / 0.08);
};
function walk(t) {
  const u = t / LOOP;
  // the right legs are in the air round u = 0.02: until then the mass has to be over the left ones
  const over = -Math.cos(u * 2 * Math.PI);
  const lag = -Math.cos((u - 0.09) * 2 * Math.PI);
  const twist = swing(u, 0.12);
  return {
    ...REST,
    hip: [0.05 * swing(u * 2, 0.1), -0.2 - 0.13 * jolt(u), 0.3 * over],
    Hips: [1.5 + 2 * jolt(u), 5 * twist, 4.5 * over],
    Chest: [9 + 4 * jolt(u, 0.02), -13 * swing(u, 0.05), 5.5 * lag],
    Head: [-9 - 3 * jolt(u, 0.045), 8 * swing(u, 0.05), -7 * lag],
    handR: [0.35 - 0.75 * swing(u, 0.0), 0.2 - 0.1 * jolt(u, 0.05), 0.22],
    handL: [0.35 + 0.75 * swing(u, 0.0), 0.2 - 0.1 * jolt(u, 0.05), -0.22],
    HandR: [-10 * swing(u, -0.1), 0, 0],
    HandL: [10 * swing(u, -0.1), 0, 0],
    ...feet((n) => stomp(u - BEAT[n] + 1)),
  };
}
/** `m`: +1 the right fist. He steps into it with the other foreleg, and the fist comes down where that step has taken
 *  him: on the enemy, well ahead of his own feet. */
const HIT = 0.98;
function hammer(m) {
  const [s, o] = m > 0 ? ['R', 'L'] : ['L', 'R'];
  const up = {
    hip: [-0.5, -0.1, 0.2 * m],
    Hips: [-5, -10 * m, 4 * m],
    Chest: [-12, -38 * m, 8 * m],
    Head: [6, 42 * m, 0],
    [`hand${s}`]: [-0.35, 3.3, 0.5 * m],
    [`Hand${s}`]: [-90, 0, 0],
    [`hand${o}`]: [1.5, 1, 0.2 * m],
    [`F${o}`]: [0.35, 0.45, 0, 10, 0],
  };
  const down = {
    hip: [1.3, -0.95, -0.1 * m],
    Hips: [11, 9 * m, 0],
    Chest: [44, 44 * m, -4 * m],
    Head: [-40, -40 * m, 0],
    [`hand${s}`]: [3.9, 0.98, -0.9 * m],
    [`Hand${s}`]: [-20, 0, 0],
    [`hand${o}`]: [-0.5, 1.1, -0.2 * m],
    [`F${o}`]: [0.8, 0, 0, 0, 0],
    [`F${s}`]: [0.2, 0, 0, 0, 0],
  };
  return table(REST, [
    [0, REST],
    [0.48, up],
    [0.76, { ...up, hip: [-0.58, -0.06, 0.22 * m], Chest: [-15, -43 * m, 9 * m], [`F${o}`]: [0.5, 0.65, 0, 10, 0] }],
    // the foot lands first, then everything he weighs goes through the fist
    [
      0.92,
      {
        ...up,
        hip: [0.75, -0.55, 0.05 * m],
        Hips: [5, 0, 0],
        Chest: [8, -8 * m, 2 * m],
        Head: [-10, 6 * m, 0],
        [`F${o}`]: [0.8, 0, 0, 0, 0],
        [`F${s}`]: [0.3, 0, 0, -8, 0],
      },
    ],
    [HIT, down],
    [HIT + 0.3, { ...down, hip: [1.34, -1.02, -0.1 * m], Chest: [47, 45 * m, -4 * m] }],
    [
      1.65,
      {
        ...REST,
        hip: [0.6, -0.3, 0],
        Chest: [12, 8 * m, 0],
        Head: [-12, 0, 0],
        [`F${o}`]: [0.5, 0.3, 0, 0, 0],
        [`F${s}`]: [0.4, 0, 0, 0, 0],
      },
    ],
    [1.9, { ...REST, hip: [0.15, -0.16, 0], Chest: [4, 0, 0], [`F${s}`]: [0.2, 0.2, 0, 0, 0] }],
    [2.15, REST],
  ]);
}
/** The skill: he drives both fists into the ground, tears a hill out of it, holds it over his head and hurls it
 *  into the crowd, where it lands at the second blow. */
const DIG = 0.6;
const BREAK = 2.5;
const REAR = {
  hip: [-0.5, 0.5, 0],
  Hips: [-20, 0, 0],
  Chest: [-13, 0, 0],
  Head: [18, 0, 0],
  ...twins('hand', [0.75, 3.4, -0.1]),
  ...pair('Hand', [-120, 0, 0]),
  FR: [0.35, 1.35, 0.1, 0, 0],
  FL: [0.55, 1.1, -0.1, 0, 0],
};
const deep = {
  hip: [0.75, -0.85, 0],
  Hips: [10, 0, 0],
  Chest: [42, 0, 0],
  Head: [-38, 0, 0],
  ...twins('hand', [1.6, 0.15, 0.25]),
};
const heave = {
  hip: [0.1, -0.5, 0],
  Hips: [4, 0, 0],
  Chest: [16, 0, 0],
  Head: [-16, 0, 0],
  ...twins('hand', [1.7, 1.3, 0.25]),
};
const quake = table(REST, [
  [0, REST],
  [
    0.36,
    { hip: [-0.25, 0.1, 0], Hips: [-6, 0, 0], Chest: [-12, 0, 0], Head: [8, 0, 0], ...twins('hand', [0.9, 2.3, 0.4]) },
  ],
  [DIG, deep],
  // it does not come at once
  [0.86, { ...deep, hip: [0.44, -0.92, 0.04], Chest: [44, 3, 0] }],
  [1.08, { ...deep, hip: [0.36, -0.8, -0.04], Chest: [37, -3, 0], ...twins('hand', [1.6, 0.35, 0.25]) }],
  [1.42, heave],
  [1.8, REAR],
  [2.16, { ...REAR, hip: [-0.62, 0.6, 0], Hips: [-24, 0, 0], Chest: [-20, 0, 0], ...twins('hand', [0.35, 3.4, -0.1]) }],
  [
    2.32,
    {
      ...REAR,
      hip: [0.5, -0.1, 0],
      Hips: [2, 0, 0],
      Chest: [12, 0, 0],
      Head: [-10, 0, 0],
      ...twins('hand', [2.2, 2.6, 0]),
      FR: [1.4, 0.3, 0.1, 0, 0],
      FL: [1.2, 0.2, -0.1, 0, 0],
    },
  ],
  [
    BREAK,
    {
      ...deep,
      FR: [1.4, 0, 0.1, 0, 0],
      FL: [1.2, 0, -0.1, 0, 0],
      hip: [1.1, -0.75, 0],
      Chest: [44, 0, 0],
      Head: [-44, 0, 0],
      ...twins('hand', [1.75, 0.2, 0.1]),
    },
  ],
  [
    2.95,
    {
      ...deep,
      FR: [1.4, 0, 0.1, 0, 0],
      FL: [1.2, 0, -0.1, 0, 0],
      hip: [1.1, -0.82, 0],
      Chest: [46, 0, 0],
      Head: [-44, 0, 0],
      ...twins('hand', [1.75, 0.18, 0.15]),
    },
  ],
  [3.5, { ...REST, hip: [0.45, -0.35, 0], Chest: [10, 0, 0], FR: [0.7, 0.35, 0.1, 0, 0], FL: [0.9, 0, -0.1, 0, 0] }],
  [3.72, { ...REST, hip: [0.12, -0.2, 0], Chest: [4, 0, 0], FL: [0.4, 0.25, 0, 0, 0] }],
  [3.9, REST],
]);
const hurt = table(REST, [
  [0, REST],
  [0.12, { hip: [-0.16, -0.16, 0.05], Chest: [-7, 9, 3], Head: [8, -8, 0] }],
  [0.5, REST],
]);
/** The forelegs give first, the fists try to hold him, then the trunk comes down. */
const fall = table(REST, [
  [0, REST],
  [0.3, { hip: [-0.2, 0, 0.1], Chest: [-14, 14, 0], Head: [12, 0, 0] }],
  [
    0.85,
    {
      hip: [0.35, -1.25, 0.1],
      Hips: [17, 0, 5],
      Chest: [16, -4, 0],
      Head: [10, 0, 0],
      ...twins('hand', [1.3, -0.1, 0.3]),
      FR: [-0.5, 0, 0.35, -20, 0],
      FL: [-0.35, 0, -0.4, -20, 0],
    },
  ],
  [
    1.25,
    {
      hip: [0.35, -1.3, 0.1],
      Hips: [18, 0, 6],
      Chest: [20, -4, 0],
      Head: [16, 0, 0],
      ...twins('hand', [1.3, -0.1, 0.35]),
    },
  ],
  [
    1.85,
    {
      hip: [0.4, -1.9, 0.15],
      Hips: [14, 0, 9],
      Chest: [38, -8, 4],
      Head: [22, 14, 0],
      ...twins('hand', [1.5, 0.9, 0.9]),
      FR: [-0.6, 0, 0.7, -20, 0],
      FL: [-0.4, 0, -0.7, -20, 0],
      BR: [-0.5, 0, 0.5, -20, 0],
      BL: [-0.6, 0, -0.5, -20, 0],
    },
  ],
]);
export const titan = [
  loopOf('Idle', 5.6, (t) => add(idle(t), { hip: [0, 0.02 * wave(t, 2.8), 0], Chest: [-1 * wave(t, 2.8), 0, 0] })),
  loopOf('Walk', LOOP, walk, { stride: GAIT.stride }),
  once('Attack', 2.15, hammer(1), { hits: [HIT] }),
  once('AttackL', 2.15, hammer(-1), { hits: [HIT] }),
  once('Skill', 3.9, quake, { hits: [DIG, BREAK] }),
  once('Hurt', 0.5, hurt),
  once('Death', 2.2, fall),
];
