// U05, the earthsplitter: legs that anchor, claws that close, and a gun that looks over its own back.
import { table, wave } from '../duty/keys.mjs';
import { add, loopOf, once, step, swing } from './motion.mjs';

const LEGS = ['R1', 'R2', 'R3', 'L1', 'L2'];
const feet = (f) => Object.fromEntries(LEGS.map((n) => [n, f(n, n[0] === 'R' ? 1 : -1)]));
/** The gun arm: `lean` carries it forward over the hull, `dip` lowers the muzzle, `yaw` swings it. */
const gun = (lean, dip = 0, yaw = 0) => ({
  Tail1: [lean * 0.3, yaw * 0.3, 0],
  Tail2: [lean * 0.3, yaw * 0.2, 0],
  Tail3: [lean * 0.2, yaw * 0.2, 0],
  Tail4: [lean * 0.2 + dip * 0.4, yaw * 0.2, 0],
  Tail5: [dip * 0.6, 24 + yaw * 0.1, 0],
});
const claws = (open, ahead = 0, side = 0, up = 0) => ({
  clawR: [ahead, up, side],
  clawL: [ahead, up, -side],
  JawR: [0, -open, 0],
  JawL: [0, open, 0],
});
const REST = {
  hip: [0, 0.05, 0],
  Hull: [0, 0, 0],
  Rump: [0, 0, 0],
  PalmR: [0, 0, 0],
  PalmL: [0, 0, 0],
  ...gun(0),
  ...claws(6),
  ...feet(() => [0, 0, 0, 0, 0]),
};
const idle = table(
  REST,
  [
    [0, {}],
    [0.6, { JawR: [0, -30, 0], clawR: [0.2, 0.2, 0.15] }],
    [0.75, { JawR: [0, 2, 0] }],
    [1.8, { ...gun(4, 0, 34), Hull: [0, 3, 0] }],
    [2.5, { JawL: [0, 30, 0], clawL: [0.2, 0.2, -0.15] }],
    [2.65, { JawL: [0, -2, 0] }],
    [3.6, { ...gun(4, 0, -34), Hull: [0, -3, 0] }],
  ],
  4.8,
);
const GAIT = { stride: 1.5, duty: 0.6, lift: 0.34, land: 0, push: 0 };
const LOOP = 0.52;
/** Every leg its own beat, so that three of the five always carry. */
const BEAT = { R1: 0, L1: 0.5, R2: 0.55, L2: 0.05, R3: 0.28 };
function walk(t) {
  const u = t / LOOP;
  return {
    ...REST,
    ...gun(3 * swing(u * 2), 0, 5 * swing(u)),
    ...claws(8, 0.05 * swing(u), 0.08),
    hip: [0, 0.08 + 0.03 * swing(u * 2), 0.04 * swing(u)],
    Hull: [1.2 * swing(u * 2, 0.2), 2.5 * swing(u), 1.6 * swing(u, 0.2)],
    ...feet((n) => step(u + BEAT[n], GAIT)),
  };
}
/** Both claws open wide, the hull drives forward, and they meet in the prey. */
const HIT = 0.6;
const WIDE = {
  ...claws(46, -0.35, 1.0, 0.45),
  PalmR: [0, -30, 0],
  PalmL: [0, 30, 0],
  hip: [-0.5, 0.16, 0],
  Hull: [-9, 0, 0],
  Rump: [8, 0, 0],
  ...gun(-16),
};
const SHUT = {
  ...claws(-8, 0.55, -0.55, 0.1),
  PalmR: [0, 26, 0],
  PalmL: [0, -26, 0],
  hip: [0.55, -0.06, 0],
  Hull: [8, 0, 0],
  Rump: [-6, 0, 0],
  ...gun(20, 6),
};
const pinch = table(REST, [
  [0, REST],
  [0.3, WIDE],
  [0.47, { ...WIDE, hip: [-0.58, 0.18, 0] }],
  [HIT, SHUT],
  [0.86, { ...SHUT, Hull: [6, 7, 4], hip: [0.5, -0.04, 0] }],
  [1.3, REST],
]);
/** The gun: it sinks on its legs, sights along the back, and the shot kicks the whole tail up. */
const SHOT = 0.7;
const SIGHT = { hip: [0, -0.16, 0], Hull: [3, 0, 0], ...gun(16, 12) };
const fire = table(REST, [
  [0, REST],
  [0.35, SIGHT],
  [SHOT - 0.03, { ...SIGHT, hip: [0.04, -0.2, 0], ...gun(19, 13) }],
  [SHOT + 0.06, { hip: [-0.32, -0.12, 0], Hull: [-7, 0, 0], ...gun(-24, -14) }],
  [1.05, { hip: [-0.1, 0, 0], ...gun(-6, -4) }],
  [1.5, REST],
]);
/** The skill: claws and legs are driven into the ground as anchors, the gun bows, and one shot opens the earth. */
const RIFT = 1.55;
const ANCHOR = {
  hip: [-0.1, -0.42, 0],
  Hull: [6, 0, 0],
  ...claws(20, 0.1, 0.35, -0.25),
  ...feet((_, m) => [0, 0, 0.16 * m, 0, 0]),
};
const rift = table(REST, [
  [0, REST],
  [
    0.22,
    { hip: [0, 0.4, 0], Hull: [-8, 0, 0], ...claws(30, 0.2, 0.5, 0.9), ...feet((_, m) => [0, 0.3, 0.16 * m, 0, 0]) },
  ],
  [0.38, ANCHOR],
  [0.8, { ...ANCHOR, ...gun(10, 10) }],
  [1.4, { ...ANCHOR, hip: [0, -0.48, 0], ...gun(30, 26) }],
  [RIFT - 0.03, { ...ANCHOR, hip: [0.04, -0.5, 0], ...gun(33, 28) }],
  [RIFT + 0.07, { ...ANCHOR, hip: [-0.5, -0.1, 0], Hull: [-15, 0, 0], ...gun(-46, -22) }],
  [2.05, { ...ANCHOR, hip: [-0.25, -0.2, 0], Hull: [-4, 0, 0], ...gun(-20, -10) }],
  [2.6, REST],
]);
const hurt = table(REST, [
  [0, REST],
  [0.1, { hip: [-0.25, -0.1, 0.05], Hull: [-7, 6, 5], ...gun(-14, 0, 20), ...claws(24, -0.1, 0.2, 0.2) }],
  [0.45, REST],
]);
const SPLAY = feet((_, m) => [0, 0.32, 0.4 * m, 0, 0]);
const fall = table(REST, [
  [0, REST],
  [0.25, { hip: [0, 0.3, 0], Hull: [-12, 0, 10], ...gun(-26, 0, 20), ...claws(40, 0, 0.4, 0.5) }],
  [0.65, { hip: [0, -0.5, 0], Hull: [3, 6, -5], ...gun(30, 10, 30), ...SPLAY }],
  [0.95, { hip: [0, -0.62, 0], Hull: [2, 7, -4], ...gun(62, 26, 44), ...claws(28, 0.1, 0.35, -0.2), ...SPLAY }],
  [1.4, { hip: [0, -0.66, 0], Hull: [2, 7, -4], ...gun(70, 28, 48), ...claws(30, 0.1, 0.4, -0.25), ...SPLAY }],
]);
export const scorpion = [
  loopOf('Idle', 4.8, (t) => add(idle(t), { hip: [0, 0.02 * wave(t, 2.4), 0], Tail3: [2 * wave(t, 2.4, 0.2), 0, 0] })),
  loopOf('Walk', LOOP, walk, { stride: GAIT.stride }),
  once('Attack', 1.3, pinch, { hits: [HIT] }),
  once('Shot', 1.5, fire, { hits: [SHOT] }),
  once('Skill', 2.6, rift, { hits: [RIFT] }),
  once('Hurt', 0.45, hurt),
  once('Death', 1.6, fall),
];
