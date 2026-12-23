// U02, the sky splitter: rides the air on slow strokes, folds up and falls like a thrown blade.
import { table, wave } from '../duty/keys.mjs';
import { add, loopOf, once } from './motion.mjs';

const HIGH = 3.2;
/** Both wings: `up` lifts, `sweep` back, `bend` folds the outer halves in (degrees). */
const wings = (up, sweep = 0, bend = 0, tip = bend) => ({
  WingR1: [0, -sweep, -up],
  WingL1: [0, sweep, up],
  WingR2: [0, -bend, -up * 0.35],
  WingL2: [0, bend, up * 0.35],
  WingR3: [0, -tip, -up * 0.3],
  WingL3: [0, tip, up * 0.3],
});
const REST = {
  hip: [0, HIGH, 0],
  Body: [0, 0, 0],
  Head: [0, 0, 0],
  Tail: [0, 0, 0],
  LegR: [30, 0, 0],
  LegL: [30, 0, 0],
  ClawR: [20, 0, 0],
  ClawL: [20, 0, 0],
  ...wings(-14),
};
/** Strokes: the outer wing trails the inner one, the body rises on the way down. */
function flap(t, loop, much, base) {
  const w = (shift) => wave(t, loop, shift);
  return {
    ...base,
    hip: [base.hip[0], base.hip[1] - 0.1 * much * 0.04 * w(0.05), base.hip[2]],
    WingR1: [0, 6 * w(0.2), 14 - much * w(0)],
    WingL1: [0, -6 * w(0.2), -14 + much * w(0)],
    WingR2: [0, 0, 6 - 0.6 * much * w(-0.1)],
    WingL2: [0, 0, -6 + 0.6 * much * w(-0.1)],
    WingR3: [0, 0, 4 - 0.6 * much * w(-0.2)],
    WingL3: [0, 0, -4 + 0.6 * much * w(-0.2)],
    Tail: [base.Tail[0] + 5 * w(0.3), 0, 0],
  };
}
const idle = (t) =>
  add(flap(t, 1.2, 24, { ...REST, Body: [-12, 0, 0] }), {
    Head: [8, 18 * wave(t, 4.8), 0],
    hip: [0.1 * wave(t, 2.4), 0, 0.14 * wave(t, 4.8)],
    Body: [0, 0, 4 * wave(t, 4.8, 0.2)],
  });
const fly = (t) =>
  flap(t, 0.8, 26, { ...REST, Body: [16, 0, 0], LegR: [62, 0, 0], LegL: [62, 0, 0], Tail: [-8, 0, 0] });

/** The stoop: up and over, wings shut, talons thrown out at the last moment, one stroke that carries it back up. */
const HIT = 0.86;
const SHUT = wings(26, 58, 16, 18);
const dive = table(REST, [
  [0, REST],
  [0.3, { hip: [-0.9, HIGH + 1.5, 0], Body: [-34, 0, 0], ...wings(26, -8, -4) }],
  [0.52, { hip: [-0.8, HIGH + 1.9, 0], Body: [12, 0, 0], Head: [18, 0, 0], ...wings(34, 20, 14) }],
  [0.66, { hip: [0.3, HIGH + 0.7, 0], Body: [52, 0, 0], ...SHUT, LegR: [70, 0, 0], LegL: [70, 0, 0] }],
  [
    HIT,
    {
      hip: [2.5, 0.75, 0],
      Body: [-26, 0, 0],
      Head: [30, 0, 0],
      Tail: [26, 0, 0],
      ...wings(34, -26, -8),
      LegR: [-44, 0, 0],
      LegL: [-44, 0, 0],
      ClawR: [-30, 0, 0],
      ClawL: [-30, 0, 0],
    },
  ],
  [0.98, { hip: [2.7, 0.85, 0], Body: [-34, 0, 0], ClawR: [44, 0, 0], ClawL: [44, 0, 0], ...wings(30, -20, -6) }],
  [1.18, { hip: [2.4, 2.1, 0], Body: [-30, 0, 0], ...wings(-52, -10, 0) }],
  [1.5, { hip: [1, HIGH + 0.5, 0], Body: [-10, 0, 0], ...wings(24) }],
  [1.8, REST],
]);
/** The skill: a climb out of the picture, a full roll, and a flat pass so fast that the air splits behind it. The
 *  machine itself flies `rush` metres while the wings are shut. */
const PASS = 1.3;
const pass = table(REST, [
  [0, REST],
  [0.3, { hip: [-0.5, HIGH - 0.5, 0], Body: [-20, 0, 0], ...wings(40, 0, 0) }],
  [0.5, { hip: [-0.8, HIGH + 1.4, 0], Body: [-60, 0, 0], ...wings(-46, 10, 0), Tail: [20, 0, 0] }],
  [0.9, { hip: [-1.4, HIGH + 4.2, 0], Body: [-40, 0, 0], ...wings(30, 20, 10) }],
  [
    1.08,
    { hip: [-1.2, HIGH + 4.1, 0], Body: [46, 0, 0], Head: [-10, 0, 0], ...SHUT, LegR: [74, 0, 0], LegL: [74, 0, 0] },
  ],
  [PASS, { hip: [0.4, 1.1, 0], Body: [6, 0, 0], ...wings(-4, 38, 20, 26) }],
  [1.62, { hip: [0.4, 1.2, 0], Body: [2, 0, 0], ...wings(-2, 30, 16, 20) }],
  [1.85, { hip: [0.2, 2.6, 0], Body: [-44, 0, 0], ...wings(-40, -10, 0), LegR: [30, 0, 0], LegL: [30, 0, 0] }],
  [2.3, REST],
]);
const hurt = table(REST, [
  [0, REST],
  [0.1, { hip: [-0.4, HIGH - 0.3, 0.1], Body: [-20, 0, 18], ...wings(30, -10) }],
  [0.5, REST],
]);
const fall = table(REST, [
  [0, REST],
  [0.2, { hip: [-0.3, HIGH + 0.2, 0], Body: [-30, 0, 30], ...wings(34, -10) }],
  [0.75, { hip: [0.3, 1.3, 0.2], Body: [40, 30, 120], ...wings(30, 30, 20) }],
  [1.0, { hip: [0.5, -0.4, 0.3], Body: [24, 40, 150], Head: [10, 20, 0], ...wings(0, 40, 24) }],
  [1.5, { hip: [0.5, -0.6, 0.3], Body: [16, 40, 162], ...wings(-10, 46, 28) }],
]);
export const falcon = [
  loopOf('Idle', 4.8, idle),
  loopOf('Walk', 0.8, fly, { stride: 4.8 }),
  once('Attack', 1.8, dive, { hits: [HIT] }),
  once('Skill', 2.3, pass, { hits: [PASS] }),
  once('Hurt', 0.5, hurt),
  once('Death', 1.7, fall, { floor: true, limp: { down: 1, limbs: ['WingR1', 'WingL1', 'LegR', 'LegL', 'Tail'] } }),
];
