// BEAST, the lion of starlight: it climbs out of the ground and is on them in one bound; called whole, it comes down
// before them, roars, and clears the field with one paw.
import { table } from '../duty/keys.mjs';
import { beast as body } from './body-beast.mjs';

const REST = {
  hip: [0, -0.03, 0],
  Hips: [0, 0, 0],
  Spine: [0, 0, 0],
  Chest: [0, 0, 0],
  Neck: [0, 0, 0],
  Head: [0, 0, 0],
  Jaw: [0, 0, 0],
  Tail1: [0, 0, 0],
  Tail2: [0, 0, 0],
  foreR: [0, 0, 0, 0, 0],
  foreL: [0, 0, 0, 0, 0],
  hindR: [0, 0, 0, 0, 0],
  hindL: [0, 0, 0, 0, 0],
  loose: [0],
};
/** Out of the hole: head and claws first, hung from its own shoulders. */
const CLIMB = {
  hip: [-0.1, 0.1, 0],
  Hips: [-58, 0, 0],
  Spine: [-8, 0, 0],
  Chest: [-6, 0, 0],
  Neck: [16, 0, 0],
  Head: [24, 0, 0],
  Jaw: [22, 0, 0],
  foreR: [0.34, 0.62, 0.08, -10, 0],
  foreL: [0.1, 0.34, -0.08, -20, 0],
  hindR: [-0.2, 0.1, 0, -30, 0],
  hindL: [-0.1, 0.2, 0, -30, 0],
  loose: [1],
};
/** Stretched out from paw to paw. */
const FLIGHT = {
  hip: [0.2, 0.75, 0],
  Hips: [-22, 0, 0],
  Spine: [6, 0, 0],
  Chest: [8, 0, 0],
  Neck: [6, 0, 0],
  Head: [4, 0, 0],
  Jaw: [26, 0, 0],
  Tail1: [16, 0, 0],
  foreR: [0.62, 0.62, 0.1, -10, 0],
  foreL: [0.5, 0.72, -0.1, -10, 0],
  hindR: [-0.6, 0.2, 0, -50, 0],
  hindL: [-0.5, 0.3, 0, -50, 0],
  loose: [1],
};
/** Down on both forepaws, everything behind it still coming. */
const LANDING = {
  hip: [0.1, -0.3, 0],
  Hips: [16, 0, 0],
  Spine: [2, 0, 0],
  Chest: [6, 0, 0],
  Neck: [6, 0, 0],
  Head: [-10, 0, 0],
  Jaw: [20, 0, 0],
  foreR: [0.32, 0, 0.12, 0, 0],
  foreL: [0.26, 0, -0.12, 0, 0],
  hindR: [0.2, 0, 0.05, 0, 0],
  hindL: [0.1, 0, 0, 0, 0],
};
/** One paw drawn back high, the weight on the other three; `m` 1 the right one. */
const cocked = (m) => ({
  hip: [-0.1, -0.06, -0.1 * m],
  Hips: [-10, 4 * m, 0],
  Spine: [-6, 6 * m, 0],
  Chest: [-10, -20 * m, 10 * m],
  Neck: [8, 14 * m, 0],
  Head: [4, 8 * m, 0],
  Jaw: [10, 0, 0],
  [m > 0 ? 'foreR' : 'foreL']: [0.1, 0.86, 0.36 * m, -30, 0],
  [m > 0 ? 'foreL' : 'foreR']: [0.16, 0, -0.06 * m, 0, 0],
});
/** The same paw across and down before it. */
const raked = (m) => ({
  hip: [0.14, -0.2, 0.08 * m],
  Hips: [8, -6 * m, 0],
  Spine: [4, 8 * m, 0],
  Chest: [12, 24 * m, -10 * m],
  Neck: [-4, -10 * m, 0],
  Head: [-8, -12 * m, -10 * m],
  Jaw: [26, 0, 0],
  [m > 0 ? 'foreR' : 'foreL']: [0.55, 0.1, -0.42 * m, 0, 0],
  [m > 0 ? 'foreL' : 'foreR']: [0.12, 0, -0.1 * m, 0, 0],
});
const INHALE = {
  hip: [-0.16, -0.12, 0],
  Hips: [-6, 0, 0],
  Chest: [-4, 0, 0],
  Neck: [26, 0, 0],
  Head: [22, 0, 0],
  Jaw: [2, 0, 0],
  foreR: [0.14, 0, 0.1, 0, 0],
  foreL: [0.1, 0, -0.1, 0, 0],
};
const ROAR = {
  hip: [0.12, 0.02, 0],
  Hips: [-8, 0, 0],
  Spine: [-6, 0, 0],
  Chest: [-12, 0, 0],
  Neck: [-16, 0, 0],
  Head: [-14, 0, 0],
  Jaw: [34, 0, 0],
  Tail1: [-20, 0, 0],
  foreR: [0.16, 0, 0.12, 0, 0],
  foreL: [0.12, 0, -0.12, 0, 0],
};
const LAND = 0.6;
const RIPS = [1, 1.35];
const pounce = table(REST, [
  [0, CLIMB],
  [0.12, { ...CLIMB, hip: [0, 0.3, 0], Hips: [-50, 0, 0] }],
  [0.3, FLIGHT],
  [
    0.5,
    { ...FLIGHT, hip: [0.2, 0.3, 0], Hips: [6, 0, 0], foreR: [0.6, 0.1, 0.1, 0, 0], foreL: [0.5, 0.2, -0.1, 0, 0] },
  ],
  [LAND, LANDING],
  [0.72, { ...LANDING, hip: [0.14, -0.36, 0] }],
  [0.9, cocked(1)],
  [RIPS[0], raked(1)],
  [1.08, raked(1)],
  [1.25, cocked(-1)],
  [RIPS[1], raked(-1)],
  [1.46, raked(-1)],
  [1.7, INHALE],
  [1.86, ROAR],
  [2.3, { ...ROAR, Neck: [-18, 0, 0] }],
  [2.6, REST],
]);
const REIGN = [0.5, 0.85, 1.4];
const reign = table(REST, [
  [0, { ...FLIGHT, hip: [0, 0.35, 0], Hips: [-34, 0, 0], Jaw: [0, 0, 0] }],
  [0.2, FLIGHT],
  [
    0.4,
    { ...FLIGHT, hip: [0.2, 0.35, 0], Hips: [6, 0, 0], foreR: [0.6, 0.1, 0.1, 0, 0], foreL: [0.5, 0.2, -0.1, 0, 0] },
  ],
  [REIGN[0], LANDING],
  [0.72, INHALE],
  [REIGN[1], ROAR],
  [1.06, { ...ROAR, Neck: [-18, 5, 0], Head: [-16, 0, 4] }],
  [1.24, { ...cocked(1), hip: [-0.2, 0.06, -0.12], Hips: [-22, 6, 0], Chest: [-16, -30, 12] }],
  [1.32, { ...cocked(1), hip: [-0.22, 0.08, -0.12], Hips: [-24, 6, 0], Chest: [-18, -34, 12] }],
  [REIGN[2], { ...raked(1), Chest: [14, 34, -12] }],
  [1.56, { ...raked(1), Chest: [14, 38, -12], hip: [0.18, -0.24, 0.1] }],
  [2, { ...REST, Neck: [-8, 0, 0], Head: [4, 0, 0] }],
  [2.4, REST],
]);
export const beast = {
  ...body,
  clips: [
    { name: 'Pounce', seconds: 2.6, loop: false, hits: [LAND, ...RIPS], key: pounce },
    { name: 'Reign', seconds: 2.4, loop: false, hits: REIGN, key: reign },
  ],
};
