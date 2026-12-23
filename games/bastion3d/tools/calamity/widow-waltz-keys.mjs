// The widow's waltz: blood sets as a sword in her palm, she stops the world with its point, goes through the crowd in
// one long step and one turn, stands with her back to it, lets the sword go and snaps her fingers, once. As
// in widow-wing-keys.mjs; where she is and how she turns is in src/data/calamity-waltz.ts, and the seconds follow it.
import { mixed } from './play.mjs';
import { AIR, asIfHeld, floats, lefts, rights } from './widow-hands.mjs';

const held = (grip, az, el) => ({ bare: 0, grip, az, el });
/** The right hand while the left one works. */
const RESTS = rights([-0.02, 0.03, 0.2], [-0.1, -0.9, 0.3], [0, 0, -1], 0.2);
const HILT = [0.15, 0.2, -0.02];
/** Her skirt between two fingers. */
const SKIRT = lefts([0.02, 0.0, 0.19], [0.3, -0.9, 0.35], [0, 0, -1], 0.75);
/** A dancer's arm, up and round over her head. */
const CROWNS = lefts([0.06, 0.38, 0.1], [0.2, 0.75, -0.6], [0.2, -0.6, -0.7], 0.1);
/** The sword drawn after her, low and out to her right. */
const TRAILS = held([-0.01, 0.12, 0.21], 122, -40);
/** Long and upright: chest open, chin up, wings swept back. */
const GLIDES = {
  ...SKIRT,
  ...TRAILS,
  y: 0.14,
  lean: 9,
  bow: -8,
  nod: 8,
  lift: 4,
  fore: 26,
  curl: 18,
  flare: 6,
  drift: [-16, 0],
};
const TURNS = {
  ...CROWNS,
  ...TRAILS,
  y: 0.19,
  lean: 0,
  bow: -11,
  nod: 14,
  lift: 22,
  fore: -12,
  curl: -8,
  flare: 18,
  trail: 0.1,
};
const STANDS = { ...SKIRT, ...held([0.0, 0.1, 0.21], 95, 2), y: 0.14, bow: -7, lift: 10, fore: 14, curl: 10, flare: 2 };
/** The left hand up beside her head, thumb on finger; `fist` 1: snapped. */
const fingers = (left, fist, point = [0.2, 1, 0.1]) => lefts(left, point, [1, 0, 0.2], fist);
const READY = fingers([0.1, 0.345, 0.15], 0.42);
/** The way up and down: out before her, palm to the ground. */
const PAST = lefts([0.17, 0.13, 0.24], [1.3, -0.35, 0.5], [0.1, -1.3, -0.2]);
const SINKS = lefts(AIR.left, AIR.point, AIR.palm, AIR.fist);
const LISTENS = { nod: 7, tilt: 5, y: 0.16, lift: 12, fore: 12, curl: 8 };
const OPENS = { nod: 10, tilt: 3, y: 0.175, lift: 32, fore: -28, curl: -12 };
const LETS = {
  bare: 1,
  y: 0.15,
  bow: -8,
  nod: 5,
  lift: 12,
  fore: 12,
  curl: 8,
  flare: 3,
  ...rights([0.0, 0.05, 0.2], [0.2, -0.95, 0.2], [0, 0, -1], 0.15),
};
const raised = { ...LETS, ...LISTENS };
/** Her wings open at once; with the hand all of her comes to rest. */
function rests(u) {
  const open = { ...LETS, ...mixed({ ...LISTENS, nod: 9 }, OPENS, Math.min(1, u * 2.6)) };
  const calm = Object.fromEntries(Object.keys(open).map((k) => [k, AIR[k] ?? 0]));
  const s = Math.max(0, (u - 0.4) / 0.6);
  return mixed(open, calm, s * s * (3 - 2 * s));
}
const OVER = { ...lefts([0.16, 0.09, 0.05], [1, 0, 0], [0, 1, 0]), lift: 26, y: 0.14 };
export const banquet = {
  seconds: 4.5,
  hits: [0.4, 3.16],
  rows: [
    [0, {}],
    [
      0.1,
      { ...lefts([0.13, 0.08, 0.06], [1, -0.3, 0], [0, -1, 0], 0.5), ...RESTS, nod: -14, look: 8, lift: 14 },
      'out',
    ],
    [
      0.25,
      { ...lefts([0.16, 0.1, 0.04], [1, 0.05, 0], [0, 1, 0], -0.35), ...RESTS, nod: -12, look: 8, lift: 20, y: 0.12 },
      'out',
    ],
    [
      0.47,
      { ...lefts([0.16, 0.12, 0.04], [1, 0.1, 0], [0, 1, 0], -0.35), ...RESTS, nod: 2, look: 6, lift: 28, y: 0.14 },
    ],
    // her right hand closes round the hilt: from here on it holds
    [0.57, { ...OVER, ...asIfHeld(HILT, 0, 88) }, 'out'],
    [0.571, { ...OVER, ...held(HILT, 0, 88) }],
    [0.68, { ...SKIRT, ...held([0.09, 0.27, 0.14], 60, 74), lift: 32, y: 0.17, bow: -10, nod: 10 }, 'out'],
    // the point comes down, and nothing moves any more but she
    [0.8, { ...SKIRT, ...held([0.13, 0.05, 0.13], 30, -80), lift: 6, y: 0.13, bow: 4, nod: -12 }, 'in'],
    [0.9, { ...SKIRT, ...held([0.12, 0.06, 0.14], 36, -76), lift: 3, y: 0.13, bow: 2, nod: -6 }],
    [1.02, GLIDES, 'out'],
    [1.16, { ...TURNS, look: 14 }, 'out'],
    [1.33, { ...TURNS, look: -12, y: 0.21, flare: 22 }],
    [1.46, { ...GLIDES, drift: [-10, 0] }],
    // stops dead, tall, and does not look round
    [1.55, STANDS, 'out'],
    [1.7, { ...STANDS, nod: 4 }],
    [1.701, { ...STANDS, ...asIfHeld([0.0, 0.1, 0.21], 95, 2), bare: 1, nod: 4 }],
    // the hand floats up in one breath and is held a moment
    ...floats([1.701, 2.6], [SKIRT, PAST, READY], (u) => mixed({ ...raised, nod: 4, tilt: 0, y: 0.14 }, raised, u)),
    [2.67, { ...LETS, ...LISTENS, ...READY }],
    // a flick of the wrist, not of the arm
    [2.72, { ...LETS, ...LISTENS, ...fingers([0.112, 0.33, 0.152], 1, [0.6, 0.85, 0.12]), nod: 9 }, 'in'],
    [2.95, { ...LETS, ...LISTENS, ...fingers([0.105, 0.338, 0.152], 0.75, [0.35, 0.95, 0.12]), nod: 9 }, 'out'],
    // the last of them falls: her wings open, and the hand sinks as slowly as it rose
    ...floats([3.12, 4.5], [fingers([0.105, 0.338, 0.152], 0.75, [0.35, 0.95, 0.12]), PAST, SINKS], rests),
    [4.501, {}],
  ],
};
