// The widow's waltz: blood sets as a sword in her palm, she stops the world with its point, dances through the crowd,
// curtsies with her back to it, and looks up. As in widow-wing-keys.mjs; where she is and how she turns in the dance is
// in src/data/calamity-waltz.ts, and the seconds here follow it.
import { asIfHeld, lefts, rights } from './widow-hands.mjs';

const held = (grip, az, el) => ({ bare: 0, grip, az, el });
/** The right hand while the left one works. */
const RESTS = rights([-0.02, 0.03, 0.2], [-0.1, -0.9, 0.3], [0, 0, -1], 0.2);
const HILT = [0.15, 0.2, -0.02];
/** Her skirt between two fingers. */
const SKIRT = lefts([0.02, 0.0, 0.19], [0.3, -0.9, 0.35], [0, 0, -1], 0.75);
const OPEN = lefts([0.03, 0.2, 0.23], [0.25, 0.35, 0.9], [0.2, 0.9, 0], -0.25);
/** The sword drawn after her, low and out to her right. */
const TRAILS = held([-0.01, 0.12, 0.21], 122, -40);
const WHIRLS = { ...OPEN, ...TRAILS, y: 0.17, lift: 24, fore: -30, curl: -14, flare: 30, trail: 0.2, bow: -9, lean: 2 };
const STANDS = { ...SKIRT, ...held([0.0, 0.1, 0.21], 95, 2), y: 0.12, lift: 12, fore: -26, flare: 4 };
export const banquet = {
  seconds: 5.2,
  hits: [0.5, 4.15],
  rows: [
    [0, {}],
    [0.2, { ...lefts([0.13, 0.08, 0.06], [1, -0.3, 0], [0, -1, 0], 0.5), ...RESTS, nod: -20, look: 8, lift: 14 }],
    [
      0.46,
      { ...lefts([0.16, 0.1, 0.04], [1, 0.05, 0], [0, 1, 0], -0.35), ...RESTS, nod: -18, look: 8, lift: 20, y: 0.12 },
    ],
    [
      0.86,
      { ...lefts([0.16, 0.12, 0.04], [1, 0.1, 0], [0, 1, 0], -0.35), ...RESTS, nod: 2, look: 6, lift: 28, y: 0.14 },
    ],
    // her right hand closes round the hilt: from here on it holds
    [1, { ...lefts([0.16, 0.09, 0.05], [1, 0, 0], [0, 1, 0]), ...asIfHeld(HILT, 0, 88), lift: 26, y: 0.14 }, 'out'],
    [1.001, { ...lefts([0.16, 0.09, 0.05], [1, 0, 0], [0, 1, 0]), ...held(HILT, 0, 88), lift: 26, y: 0.14 }],
    [1.2, { ...SKIRT, ...held([0.09, 0.27, 0.14], 60, 74), lift: 32, y: 0.16, bow: -8, nod: 8 }, 'out'],
    [1.35, { ...SKIRT, ...held([0.13, 0.05, 0.13], 30, -80), lift: 8, y: 0.12, bow: 10, nod: -20 }, 'in'],
    [1.6, { ...SKIRT, ...held([0.12, 0.06, 0.14], 36, -76), lift: 6, y: 0.12, bow: 8, nod: -16 }],
    [1.95, { ...SKIRT, ...TRAILS, y: 0.13, lean: 13, bow: 2, nod: -10, look: -10, lift: 10, drift: [-22, 0], roll: 3 }],
    [2.3, { ...WHIRLS, look: 16, nod: 6, roll: 5 }],
    [2.8, { ...WHIRLS, look: -14, nod: 10, roll: -5, y: 0.2, flare: 34 }],
    [3.4, { ...WHIRLS, look: 12, nod: 4, roll: 5, flare: 38, lift: 14, fold: 0.2 }],
    [3.62, { ...STANDS, bow: -4, nod: 6 }, 'out'],
    [3.92, { ...STANDS, left: [0.0, 0.03, 0.23], y: 0.05, bow: 22, lean: 9, nod: -36, tilt: 6, lift: -10, flare: 12 }],
    [4.05, { ...STANDS, left: [0.0, 0.03, 0.23], y: 0.045, bow: 23, lean: 9, nod: -38, tilt: 6, lift: -12, flare: 13 }],
    // she looks up, and time runs again
    [4.15, { ...STANDS, y: 0.09, bow: -6, nod: 16, lift: 34, fore: -34, curl: -16 }, 'in'],
    [4.55, { ...STANDS, y: 0.15, bow: -8, nod: 14, lift: 26, fore: -28 }, 'out'],
    [4.7, { ...STANDS, y: 0.13, bow: -3, nod: 4, lift: 20, fore: -20 }],
    [
      4.701,
      { ...STANDS, ...asIfHeld([0.0, 0.1, 0.21], 95, 2), bare: 1, y: 0.13, bow: -3, nod: 4, lift: 20, fore: -20 },
    ],
    [5.2, {}],
  ],
};
