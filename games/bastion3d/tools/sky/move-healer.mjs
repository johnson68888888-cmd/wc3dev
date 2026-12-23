// U04, the drifting mender: a bell that breathes and five arms, each busy with its own thoughts until they agree.
import { table, wave } from '../duty/keys.mjs';
import { add, loopOf, once } from './motion.mjs';

const HIGH = 1.5;
/** Headings of the arms round the bell, from straight ahead towards its right. */
const AT = [1.57, 0.5, 3.05, 4.2, -0.95];
/** Arm `n` lifted outwards by `up` degrees at the root, opening `on` more at every joint after it. */
function arm(n, up, on, twist = 0) {
  const [c, s] = [Math.cos(AT[n]), Math.sin(AT[n])];
  const out = (deg) => [-deg * c, twist, -deg * s];
  return Object.fromEntries([1, 2, 3, 4].map((k) => [`Arm${n + 1}_${k}`, out(k === 1 ? up : on)]));
}
const all = (up, on, twist) => Object.assign({}, ...AT.map((_, n) => arm(n, up, on, twist)));
const REST = { hip: [0, HIGH, 0], Dome: [0, 0, 0], ...all(0, 0) };
const drift = (t, loop, much) => {
  const out = { hip: [0, 0.12 * wave(t, loop / 2), 0], Dome: [2 * wave(t, loop, 0.2), 0, 3 * wave(t, loop)] };
  for (let n = 0; n < 5; n++) {
    const [c, s] = [Math.cos(AT[n]), Math.sin(AT[n])];
    for (let k = 1; k <= 4; k++) {
      const a = much * (0.6 + k * 0.35) * wave(t, loop / (n % 2 ? 2 : 1), n * 0.23 - k * 0.1);
      out[`Arm${n + 1}_${k}`] = [-a * c, 0.4 * a, -a * s];
    }
  }
  return out;
};
/** On the way the bell leans in and the arms trail. */
const go = (t) =>
  add(add({ ...REST, Dome: [13, 0, 0] }, drift(t, 2, 5)), {
    ...Object.assign(
      {},
      ...AT.map((_, n) => Object.fromEntries([1, 2, 3].map((k) => [`Arm${n + 1}_${k}`, [9, 0, 0]]))),
    ),
  });
/** Mending: the two front arms reach out, claws together, and the light passes between them. */
const HIT = 0.6;
const GIVE = { ...arm(1, 44, 14, -10), ...arm(4, 44, 14, 10), Dome: [-9, 0, 0], hip: [0.1, HIGH + 0.15, 0] };
const mend = table(REST, [
  [0, REST],
  [0.28, { ...arm(1, -14, -10), ...arm(4, -14, -10), Dome: [7, 0, 0], hip: [-0.1, HIGH - 0.1, 0] }],
  [HIT, GIVE],
  [1.1, { ...GIVE, ...arm(1, 48, 12, -14), ...arm(4, 40, 16, 14) }],
  [1.5, REST],
]);
/** The skill: every arm curls under the bell round one spark, then all of them open at once like a flower. */
const BLOOM = 1.15;
const bloom = table(REST, [
  [0, REST],
  [0.45, { hip: [0, HIGH - 0.35, 0], ...all(-20, -16) }],
  [0.95, { hip: [0, HIGH - 0.5, 0], ...all(-26, -20), Dome: [0, 60, 0] }],
  [BLOOM, { hip: [0, HIGH + 0.9, 0], ...all(62, 13), Dome: [0, 150, 0] }],
  [1.7, { hip: [0, HIGH + 1, 0], ...all(66, 9), Dome: [0, 240, 0] }],
  [2.4, { ...REST, Dome: [0, 360, 0] }],
]);
const hurt = table(REST, [
  [0, REST],
  [0.1, { hip: [-0.25, HIGH - 0.15, 0], Dome: [-18, 0, 10], ...all(22, -8) }],
  [0.5, REST],
]);
const fall = table(REST, [
  [0, REST],
  [0.25, { hip: [0, HIGH + 0.3, 0], Dome: [-10, 40, 14], ...all(34, 10) }],
  [0.8, { hip: [0.1, -0.5, 0], Dome: [14, 80, -16], ...all(50, 16) }],
  [1.05, { hip: [0.1, -1.2, 0], Dome: [8, 90, 22], ...all(70, 18) }],
  [1.5, { hip: [0.1, -1.3, 0], Dome: [6, 94, 26], ...all(74, 20) }],
]);
export const healer = [
  loopOf('Idle', 4.8, (t) => add(REST, drift(t, 4.8, 5))),
  loopOf('Walk', 2, go, { stride: 5 }),
  once('Attack', 1.5, mend, { hits: [HIT] }),
  once('Skill', 2.4, bloom, { hits: [BLOOM] }),
  once('Hurt', 0.5, hurt),
  once('Death', 1.6, fall, {
    floor: true,
    limp: { down: 0.8, limbs: ['Arm1_1', 'Arm2_1', 'Arm3_1', 'Arm4_1', 'Arm5_1'] },
  }),
];
