// U03, the thunder fang: all spring. Low before every leap, long in the air, and never still when it lands.
import { table, wave } from '../duty/keys.mjs';
import { add, loopOf, once, ripple, step, swing } from './motion.mjs';

const TAIL = { Tail1: [0, 0, 0], Tail2: [0, 0, 0], Tail3: [0, 0, 0], Tail4: [0, 0, 0], Tail5: [0, 0, 0] };
const FEET = { foreR: [0, 0, 0, 0, 0], foreL: [0, 0, 0, 0, 0], hindR: [0, 0, 0, 0, 0], hindL: [0, 0, 0, 0, 0] };
const REST = {
  hip: [0, -0.04, 0],
  Hips: [0, 0, 0],
  Chest: [0, 0, 0],
  Neck: [0, 0, 0],
  Head: [0, 0, 0],
  ...TAIL,
  ...FEET,
};
const idle = table(
  REST,
  [
    [0, {}],
    [1.2, { Neck: [-8, 20, 0], Head: [-4, 14, 6], hip: [0, -0.05, -0.02] }],
    [2.3, { Neck: [22, 4, 0], Head: [10, 0, 0], Chest: [5, 0, 0], hip: [0, -0.1, 0] }],
    [2.8, { Neck: [24, -6, 0], Head: [12, -4, 0], Chest: [5, 0, 0], foreR: [0.12, 0, 0, 0, 0] }],
    [3.8, { Neck: [-6, -22, 0], Head: [-4, -12, -5] }],
  ],
  4.8,
);
/** A bounding run: hind legs together, a flight, forelegs together; the spine folds and stretches. */
const GAIT = { stride: 3.6, duty: 0.3, lift: 0.42, land: 0, push: 30 };
const LOOP = 0.46;
function run(t) {
  const u = t / LOOP;
  const fold = swing(u, 0.05);
  return {
    ...REST,
    hip: [0, 0.02 + 0.14 * swing(u, -0.12), 0],
    Hips: [9 * swing(u, 0.2), 0, 0],
    Chest: [-14 * fold, 0, 0],
    Neck: [10 + 9 * fold, 0, 0],
    Head: [-6 - 5 * fold, 0, 0],
    ...ripple('Tail', 5, t, LOOP * 2, 3, 6, -5),
    hindR: step(u, GAIT),
    hindL: step(u + 0.09, GAIT),
    foreR: step(u + 0.5, GAIT),
    foreL: step(u + 0.6, GAIT),
  };
}
const CROUCH = {
  hip: [-0.34, -0.3, 0],
  Hips: [6, 0, 0],
  Chest: [12, 0, 0],
  Neck: [-14, 0, 0],
  Head: [-8, 0, 0],
  Tail1: [-18, 0, 0],
  Tail2: [-14, 0, 0],
  Tail3: [-8, 0, 0],
};
const AIR = {
  hip: [0.35, 0.62, 0],
  Hips: [-16, 0, 0],
  Chest: [-14, 0, 0],
  Neck: [6, 0, 0],
  Head: [-22, 0, 0],
  Tail1: [22, 0, 0],
  Tail2: [14, 0, 0],
  Tail3: [8, 0, 0],
  foreR: [0.75, 0.95, 0.06, -20, 0],
  foreL: [0.6, 1.05, -0.06, -20, 0],
  hindR: [-0.75, 0.3, 0, -40, 0],
  hindL: [-0.62, 0.36, 0, -40, 0],
};
/** Lands on the prey with both paws, bites, and tears it round. */
const TEAR = {
  hip: [0.3, -0.16, 0],
  Hips: [6, 0, 0],
  Chest: [20, 0, 0],
  Neck: [30, 0, 0],
  Head: [16, 0, 0],
  foreR: [0.35, 0, 0.12, 0, 0],
  foreL: [0.25, 0, -0.12, 0, 0],
  hindR: [0.12, 0, 0, 0, 0],
  hindL: [-0.05, 0, 0, 0, 0],
};
const HIT = 0.56;
const pounce = table(REST, [
  [0, REST],
  [0.22, CROUCH],
  [0.36, { ...CROUCH, hip: [-0.4, -0.36, 0] }],
  [0.48, AIR],
  [HIT, TEAR],
  [0.72, { ...TEAR, Neck: [26, 30, 0], Head: [10, 16, 24], Chest: [16, 10, 0] }],
  [0.88, { ...TEAR, Neck: [16, -32, 0], Head: [4, -18, -26], Chest: [10, -12, 0] }],
  [1.2, REST],
]);
/** The skill: three leaps from flank to flank, each shorter than the last, and a howl that calls the bolt down. */
const LEAPS = [0.62, 0.98, 1.34];
const HOWL = 1.95;
const slash = (m) => ({
  ...TEAR,
  Hips: [4, 16 * m, 0],
  Chest: [14, 22 * m, -8 * m],
  Neck: [18, 18 * m, 0],
  [m > 0 ? 'foreR' : 'foreL']: [0.6, 0.12, -0.3 * m, 0, 0],
});
const storm = table(REST, [
  [0, REST],
  [0.26, CROUCH],
  [0.44, { ...CROUCH, hip: [-0.42, -0.38, 0] }],
  [0.54, AIR],
  [LEAPS[0], slash(1)],
  [0.76, { ...CROUCH, hip: [-0.2, -0.3, 0] }],
  [0.88, AIR],
  [LEAPS[1], slash(-1)],
  [1.12, { ...CROUCH, hip: [-0.2, -0.3, 0] }],
  [1.24, AIR],
  [LEAPS[2], slash(1)],
  [1.6, { ...REST, hip: [-0.2, -0.22, 0], Chest: [8, 0, 0], Neck: [26, 0, 0], Head: [20, 0, 0] }],
  [
    1.86,
    {
      ...REST,
      hip: [-0.12, 0.02, 0],
      Hips: [-10, 0, 0],
      Chest: [-14, 0, 0],
      Neck: [-34, 0, 0],
      Head: [-38, 0, 0],
      Tail1: [-10, 0, 0],
    },
  ],
  [
    HOWL,
    { ...REST, hip: [-0.1, 0.02, 0], Hips: [-10, 0, 0], Chest: [-15, 0, 0], Neck: [-36, 0, 0], Head: [-42, 0, 0] },
  ],
  [2.3, { ...REST, hip: [-0.1, 0, 0], Hips: [-9, 0, 0], Chest: [-14, 0, 0], Neck: [-34, 0, 0], Head: [-36, 0, 0] }],
  [2.7, REST],
]);
const hurt = table(REST, [
  [0, REST],
  [0.09, { hip: [-0.16, -0.14, 0.03], Chest: [-6, 12, 0], Neck: [10, -26, 0], Head: [6, -14, 12], Tail1: [-14, 0, 0] }],
  [0.38, REST],
]);
const fall = table(REST, [
  [0, REST],
  [0.16, { hip: [-0.12, 0, 0], Chest: [-12, 0, 0], Neck: [-20, 10, 0], Head: [-10, 0, 0] }],
  [0.42, { hip: [0.1, -0.4, 0.1], Hips: [4, 0, 14], Neck: [20, 0, 0], loose: [0.2] }],
  [
    0.85,
    { hip: [0.1, -0.95, 0.35], Hips: [0, 6, 84], Chest: [0, 4, 0], Neck: [16, 10, 0], Head: [10, 0, 0], loose: [1] },
  ],
  [
    1.2,
    {
      hip: [0.1, -1, 0.35],
      Hips: [0, 6, 88],
      Neck: [6, 14, 0],
      foreR: [0.2, 0.1, 0, 0, 0],
      hindR: [-0.15, 0.1, 0, 0, 0],
      loose: [1],
    },
  ],
]);
export const wolf = [
  loopOf('Idle', 4.8, (t) =>
    add(idle(t), {
      ...ripple('Tail', 5, t, 2.4, 5, 2),
      Chest: [1.2 * wave(t, 1.2), 0, 0],
      hip: [0, 0.012 * wave(t, 1.2), 0],
    }),
  ),
  loopOf('Walk', LOOP, run, { stride: GAIT.stride }),
  once('Attack', 1.2, pounce, { hits: [HIT] }),
  once('Skill', 2.7, storm, { hits: [...LEAPS, HOWL] }),
  once('Hurt', 0.38, hurt),
  once('Death', 1.4, fall, { floor: true, limp: { down: 0.85, limbs: ['ForeR', 'ForeL', 'ShinR', 'ShinL', 'Tail1'] } }),
];
