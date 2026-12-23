// U07, the mountain titan: four pillars and two arms. The legs carry, the trunk turns, and the fists fall like towers.
import { table, wave } from '../duty/keys.mjs';
import { add, loopOf, once, pair, step, swing, thud, twins } from './motion.mjs';

const LEGS = ['FR', 'FL', 'BR', 'BL'];
const side = (n) => (n.endsWith('R') ? 1 : -1);
const feet = (f) => Object.fromEntries(LEGS.map((n) => [n, f(n, side(n))]));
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
/** Four beats, three feet always down: every step is a decision. */
const GAIT = { stride: 2.6, duty: 0.72, lift: 0.5, land: 6, push: 10 };
const LOOP = 1.6;
const BEAT = { BR: 0, FR: 0.25, BL: 0.5, FL: 0.75 };
function walk(t) {
  const u = t / LOOP;
  const [s, c] = [swing(u, 0.1), swing(u, 0.35)];
  return {
    ...REST,
    hip: [0.03 * swing(u * 2), -0.16 - 0.1 * thud(u, 4), 0.15 * s],
    Hips: [2 * swing(u * 2, 0.2), 5 * c, -2.6 * s],
    Chest: [5 + 3 * thud(u, 4), -11 * c, 3.4 * s],
    Head: [-5, 6 * c, 0],
    handR: [0.35 - 0.6 * c, 0.35 + 0.12 * Math.abs(c), 0.1],
    handL: [0.35 + 0.6 * c, 0.35 + 0.12 * Math.abs(c), -0.1],
    ...feet((n) => step(u - BEAT[n] + 1, GAIT)),
  };
}
/** `m`: +1 the right fist, swung from far behind the hip over the shoulder and straight into the ground ahead. */
const HIT = 0.98;
function hammer(m) {
  const [s, o] = m > 0 ? ['R', 'L'] : ['L', 'R'];
  const up = {
    hip: [-0.5, -0.1, 0.2 * m],
    Hips: [-5, -10 * m, 4 * m],
    Chest: [-10, -38 * m, 8 * m],
    Head: [6, 42 * m, 0],
    [`hand${s}`]: [-0.35, 3.3, 0.5 * m],
    [`Hand${s}`]: [-90, 0, 0],
    [`hand${o}`]: [1.3, 0.9, 0.2 * m],
    [`F${o}`]: [0.35, 0.3, 0, 10, 0],
  };
  const down = {
    hip: [0.55, -0.62, -0.1 * m],
    Hips: [11, 9 * m, 0],
    Chest: [32, 40 * m, -4 * m],
    Head: [-32, -42 * m, 0],
    [`hand${s}`]: [1.95, 0.35, -1.1 * m],
    [`Hand${s}`]: [-10, 0, 0],
    [`hand${o}`]: [-0.4, 1.1, -0.2 * m],
    [`F${o}`]: [0.6, 0, 0, 0, 0],
  };
  return table(REST, [
    [0, REST],
    [0.5, up],
    [0.82, { ...up, hip: [-0.58, -0.06, 0.22 * m], Chest: [-13, -43 * m, 9 * m] }],
    [HIT, down],
    [HIT + 0.26, { ...down, hip: [0.56, -0.68, -0.1 * m], Chest: [34, 41 * m, -4 * m] }],
    [1.6, add(REST, { hip: [0.1, 0, 0], Chest: [4, 8 * m, 0], [`F${o}`]: [0.3, 0.2, 0, 0, 0] })],
    [2, REST],
  ]);
}
/** The skill: he rears on his hind legs with both fists over his head, hangs there, and comes down with everything. */
const QUAKE = 1.7;
const REAR = {
  hip: [-0.55, 0.62, 0],
  Hips: [-23, 0, 0],
  Chest: [-14, 0, 0],
  Head: [20, 0, 0],
  ...twins('hand', [0.75, 3.5, -0.75]),
  ...pair('Hand', [-120, 0, 0]),
  FR: [0.35, 1.7, 0.1, 0, 0],
  FL: [0.55, 1.45, -0.1, 0, 0],
};
const quake = table(REST, [
  [0, REST],
  [
    0.45,
    {
      hip: [0.15, -0.72, 0],
      Hips: [7, 0, 0],
      Chest: [22, 0, 0],
      Head: [-20, 0, 0],
      ...twins('hand', [-0.5, 0.75, 0.35]),
    },
  ],
  [
    0.72,
    {
      hip: [0.12, -0.76, 0],
      Hips: [8, 0, 0],
      Chest: [25, 0, 0],
      Head: [-22, 0, 0],
      ...twins('hand', [-0.6, 0.8, 0.4]),
    },
  ],
  [1.15, REAR],
  [1.52, { ...REAR, hip: [-0.6, 0.72, 0], Hips: [-26, 0, 0], Chest: [-18, 0, 0] }],
  [
    QUAKE,
    {
      hip: [0.6, -0.85, 0],
      Hips: [10, 0, 0],
      Chest: [44, 0, 0],
      Head: [-44, 0, 0],
      ...twins('hand', [1.75, 0.2, -0.65]),
      FR: [0.4, 0, 0.25, 0, 0],
      FL: [0.4, 0, -0.25, 0, 0],
    },
  ],
  [
    2.15,
    {
      hip: [0.6, -0.9, 0],
      Hips: [10, 0, 0],
      Chest: [46, 0, 0],
      Head: [-44, 0, 0],
      ...twins('hand', [1.75, 0.18, -0.6]),
      FR: [0.4, 0, 0.25, 0, 0],
      FL: [0.4, 0, -0.25, 0, 0],
    },
  ],
  [2.7, { ...REST, hip: [0.15, -0.35, 0], Chest: [10, 0, 0], FR: [0.3, 0.2, 0.15, 0, 0], FL: [0.2, 0, -0.12, 0, 0] }],
  [3.1, REST],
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
  once('Attack', 2, hammer(1), { hits: [HIT] }),
  once('AttackL', 2, hammer(-1), { hits: [HIT] }),
  once('Skill', 3.1, quake, { hits: [QUAKE] }),
  once('Hurt', 0.5, hurt),
  once('Death', 2.2, fall),
];
