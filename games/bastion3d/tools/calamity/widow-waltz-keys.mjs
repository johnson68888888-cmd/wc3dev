// The widow's waltz: blood sets as a sword in her palm, she stops the world with its point, goes through the crowd in
// one long step and one turn, stands with her back to it, lets the sword go and snaps her fingers, once. As
// in widow-wing-keys.mjs; where she is and how she turns is in src/data/calamity-waltz.ts, and the seconds follow it.
import { asIfHeld, lefts, rights } from './widow-hands.mjs';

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
const fingers = (left, fist) => lefts(left, [0.2, 1, 0.1], [1, 0, 0.2], fist);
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
const OVER = { ...lefts([0.16, 0.09, 0.05], [1, 0, 0], [0, 1, 0]), lift: 26, y: 0.14 };
export const banquet = {
  seconds: 4.4,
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
    // the hand floats out and up, in no hurry, and is held a moment
    [2.02, { ...LETS, ...lefts([0.09, 0.12, 0.21], [0.6, 0.2, 0.6], [0, 1, 0], -0.1), nod: 2, y: 0.15 }],
    [2.36, { ...LETS, ...fingers([0.1, 0.28, 0.18], 0.1), nod: 7, tilt: 3, y: 0.158 }],
    [2.58, { ...LETS, ...fingers([0.1, 0.35, 0.14], 0.42), nod: 6, tilt: 5, y: 0.16 }, 'out'],
    [2.69, { ...LETS, ...fingers([0.1, 0.355, 0.14], 0.45), nod: 6, tilt: 5, y: 0.16 }],
    [2.73, { ...LETS, ...fingers([0.125, 0.32, 0.15], 1), nod: 9, tilt: 4 }, 'in'],
    [3.1, { ...LETS, ...fingers([0.12, 0.315, 0.15], 0.9), nod: 10, tilt: 4 }],
    // the last of them falls: her wings open, and the hand sinks as slowly as it rose
    [3.24, { ...LETS, ...fingers([0.12, 0.31, 0.17], 0.4), nod: 14, lift: 34, fore: -30, curl: -14, y: 0.18 }, 'out'],
    [
      3.75,
      {
        ...LETS,
        ...lefts([0.12, 0.18, 0.21], [0.8, 0.25, 0.5], [0.2, 1, 0], -0.1),
        nod: 9,
        tilt: 3,
        lift: 26,
        fore: -20,
        curl: -8,
        y: 0.17,
      },
    ],
    [4.4, {}],
  ],
};
