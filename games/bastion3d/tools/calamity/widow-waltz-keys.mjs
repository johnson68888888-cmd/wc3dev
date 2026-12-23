// The widow's waltz: blood sets as a sword in her palm, she stops the world with its point, goes through the crowd in
// one long step and one turn, stands with her back to it, lets the sword go and pats her open palm lightly, twice. As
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
/** Her left palm lies open before her breast; the right hand is `over` it, palm down, and pats it from above. */
const palms = (over) => ({
  ...lefts([0.18, 0.12, 0.02], [0.75, 0.1, 0.65], [0, 1, 0], -0.35),
  ...rights([0.18, 0.12 + over, 0.02], [0.75, 0.15 + over * 2, -0.65], [0, -1, 0], -0.55),
});
const CLAPS = { bare: 1, y: 0.15, bow: -8, nod: 6, tilt: 5, lift: 16, fore: 6, curl: 4, flare: 3 };
const OVER = { ...lefts([0.16, 0.09, 0.05], [1, 0, 0], [0, 1, 0]), lift: 26, y: 0.14 };
export const banquet = {
  seconds: 3.1,
  hits: [0.4, 2.43],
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
    [1.84, { ...CLAPS, ...palms(0.07) }, 'out'],
    [1.93, { ...CLAPS, ...palms(-0.035), nod: 9 }, 'in'],
    [2.0, { ...CLAPS, ...palms(-0.025), nod: 8 }],
    [2.13, { ...CLAPS, ...palms(0.07), tilt: 3, y: 0.155 }, 'out'],
    [2.23, { ...CLAPS, ...palms(-0.035), tilt: 4, nod: 11 }, 'in'],
    [2.36, { ...CLAPS, ...palms(-0.032), tilt: 4, nod: 10 }],
    // the last of them falls: her wings open, her hands part
    [2.46, { ...CLAPS, ...palms(0.05), nod: 14, lift: 34, fore: -30, curl: -14, y: 0.18 }, 'out'],
    [2.75, { ...CLAPS, ...palms(0.09), nod: 10, lift: 24, fore: -20, y: 0.16 }],
    [3.1, {}],
  ],
};
