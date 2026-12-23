// What the pale widow does under her umbrella: rows of [second, pose, how it gets there]; what a pose leaves out is as
// in widow-rig.mjs. She hardly moves; when she does it is over at once.
import { lefts } from './widow-hands.mjs';

const SHUT = { grip: [0.13, 0.15, 0.04], az: 0, el: 36, bow: 6, nod: -10 };
const ALOFT = { grip: [0.05, 0.34, 0.045], az: 0, el: 90 };
/** Left hand: raised to snap its fingers; held out, palm up. */
const RAISED = { left: [0.12, 0.27, 0.075], point: [0.25, 1, 0], palm: [1, 0, 0.2], fist: 0.35 };
const OFFERS = { left: [0.15, 0.13, 0.13], point: [1, 0.25, 0.25], palm: [0, 1, 0], fist: -0.3 };
const TALON = -0.4;
/** She too never touches the ground: the hem hangs free of it and is blown back. */
export const HOVER = { y: 0.14, drift: [-7, 0], flare: -7, trail: 0.5 };
const idle = {
  seconds: 3.927,
  loop: true,
  turns: 1,
  rows: [
    [0, {}],
    [1.4, { y: 0.155, look: 8, nod: -3, left: [0.07, 0.04, 0.13], roll: 2, drift: [-9, 3] }],
    [2.8, { y: 0.128, look: -6, nod: -5, tilt: 4, left: [0.05, 0.03, 0.135], drift: [-6, -3] }],
  ],
};
const alert = {
  seconds: 3.927,
  loop: true,
  turns: 1,
  rows: [
    [0, { ...OFFERS, grip: [0.05, 0.17, 0.09], az: 120, el: 74, nod: -12, bow: 4 }],
    [2, { ...OFFERS, grip: [0.05, 0.18, 0.09], az: 110, el: 76, nod: -14, bow: 6, look: 6 }],
  ],
};
/** No step to be seen: she glides, and the cloth comes after. */
/** Leaning into the way she drifts, the umbrella over her, skirt and free arm left behind. */
const FLOATS = { lean: 13, bow: 3, nod: -13, trail: 0.7, flare: -12, point: [-0.6, -0.8, 0.3] };
const walk = {
  seconds: 1.9,
  loop: true,
  turns: 1,
  stride: 0.5,
  rows: [
    [0, { ...FLOATS, y: 0.15, drift: [-25, 5], left: [-0.05, 0.05, 0.16], roll: 2 }],
    [0.95, { ...FLOATS, y: 0.178, lean: 15, drift: [-30, -5], left: [-0.075, 0.065, 0.17], roll: -2 }],
  ],
};
const hurt = {
  seconds: 0.55,
  rows: [
    [0, {}],
    [0.07, { bow: -11, twist: -12, nod: -10, x: -0.03, drift: [14, 0], tilt: 8 }, 'out'],
    [0.55, {}],
  ],
};
const stagger = {
  seconds: 1.9,
  rows: [
    [0, {}],
    [0.12, { bow: -20, nod: 18, x: -0.09, grip: [0.0, 0.2, 0.19], az: 120, el: 30, drift: [26, 0], tilt: 12 }, 'out'],
    [0.6, { bow: 24, lean: 8, nod: -28, x: -0.12, grip: [0.07, 0.1, 0.13], az: 60, el: 60, drift: [-8, 0], flare: 8 }],
    [1.15, { bow: 20, lean: 7, nod: -24, x: -0.12, grip: [0.07, 0.1, 0.13], az: 70, el: 60, flare: 6 }],
    [1.9, {}],
  ],
};
/** The umbrella falls from her hand; she sinks into her own skirts and is only blood. */
const death = {
  seconds: 3.8,
  rows: [
    [0, {}],
    [0.3, { bow: -18, nod: 22, grip: [0.02, 0.2, 0.18], az: 120, el: 34, shake: 0.7, drift: [16, 0] }, 'out'],
    [1, { bow: 4, nod: -6, y: -0.05, grip: [0.09, 0.06, 0.17], az: 70, el: 24, flare: 10 }],
    [1.7, { bow: 22, lean: 6, nod: -34, y: -0.24, grip: [0.14, 0.05, 0.16], az: 50, el: 8, flare: 42, tilt: 10 }, 'in'],
    [
      2.4,
      { bow: 32, lean: 8, nod: -40, y: -0.27, grip: [0.14, 0.05, 0.16], az: 50, el: 4, flare: 48, tilt: 12 },
      'out',
    ],
    [3.8, { bow: 36, lean: 10, nod: -42, y: -0.29, grip: [0.14, 0.05, 0.16], az: 50, el: 3, flare: 50, sway: 0 }],
  ],
};
/** Her free hand grows talons: across, back again, and it closes on what they left behind. */
const ASIDE = { grip: [0.0, 0.17, 0.11], az: 160, el: 58 };
const talons = {
  seconds: 1.5,
  hits: [0.32, 0.56, 0.98],
  rows: [
    [0, {}],
    [
      0.19,
      { ...ASIDE, ...lefts([-0.05, 0.25, 0.17], [0, 1, 0.5], [1, 0, 0], TALON), twist: 30, bow: -5, nod: -4, x: -0.02 },
    ],
    [
      0.32,
      {
        ...ASIDE,
        ...lefts([0.16, 0.1, -0.03], [0.8, -0.6, -0.5], [-0.4, -0.2, -1], TALON),
        twist: -30,
        bow: 13,
        lean: 7,
        nod: -10,
        x: 0.04,
        drift: [10, -8],
      },
      'in',
    ],
    [
      0.42,
      {
        ...ASIDE,
        ...lefts([0.12, 0.06, -0.02], [0.6, -0.8, -0.4], [-0.4, 0, -1], TALON),
        twist: -36,
        bow: 13,
        x: 0.05,
      },
      'out',
    ],
    [
      0.56,
      {
        ...ASIDE,
        ...lefts([0.09, 0.25, 0.18], [0.4, 0.7, 0.8], [-0.6, 0, 0.7], TALON),
        twist: 28,
        bow: -3,
        nod: -4,
        x: 0.04,
        drift: [4, 12],
      },
      'in',
    ],
    [
      0.78,
      { ...ASIDE, ...lefts([0.16, 0.16, 0.1], [1, 0.3, 0], [0, 1, 0], TALON), twist: 8, bow: 2, nod: -10, x: 0.03 },
      'out',
    ],
    [
      0.88,
      { ...ASIDE, ...lefts([0.17, 0.15, 0.1], [1, 0.3, 0], [0, 1, 0], TALON), twist: 8, bow: 4, nod: -12, x: 0.03 },
    ],
    [
      0.98,
      { ...ASIDE, ...lefts([0.15, 0.2, 0.09], [0.6, 0.9, 0], [-0.8, 0.4, 0], 1), bow: -3, nod: -4, x: 0.02 },
      'in',
    ],
    [1.2, { ...ASIDE, ...lefts([0.15, 0.2, 0.09], [0.6, 0.9, 0], [-0.8, 0.4, 0], 1), bow: -3, nod: -5, x: 0.01 }],
    [1.5, {}],
  ],
};
/** Thrown up it empties itself into the sky; then she has only to look on. */
const shower = {
  seconds: 1.9,
  hits: [0.56],
  rows: [
    [0, {}],
    [0.36, { grip: [0.1, 0.05, 0.09], az: 0, el: 78, bow: 14, nod: -14, y: 0.1, flare: 6, spin: -90 }],
    [0.56, { ...ALOFT, bow: -8, nod: 18, y: 0.19, flare: -6, spin: 270 }, 'in'],
    [0.85, { ...ALOFT, ...OFFERS, el: 84, bow: -8, nod: 16, spin: 560 }, 'out'],
    [1.45, { ...ALOFT, ...OFFERS, grip: [0.06, 0.28, 0.06], el: 82, bow: -3, nod: 4, spin: 680 }],
    [1.9, { spin: 720 }],
  ],
};
/** Up out of the ground with them; then a turn of the hand, and the lids fall. */
const summon = {
  seconds: 2.2,
  hits: [0.46],
  rows: [
    [0, {}],
    [0.26, { ...lefts([0.14, -0.01, 0.1], [1, -0.35, 0], [0, 1, 0], -0.3), bow: 12, nod: -16, lean: 4 }],
    [0.46, { ...lefts([0.14, 0.28, 0.1], [0.4, 0.9, 0.1], [-0.6, 0.6, 0], 0.4), bow: -9, nod: 8, y: 0.18 }, 'in'],
    [0.9, { ...lefts([0.13, 0.27, 0.11], [0.4, 0.9, 0.1], [-0.6, 0.6, 0], 0.6), bow: -8, nod: 5 }, 'out'],
    [1.06, { ...lefts([0.17, 0.18, 0.14], [1, 0.2, 0.3], [0, 1, 0], TALON), bow: 4, nod: -8, drift: [8, 0] }, 'in'],
    [1.55, { ...lefts([0.17, 0.17, 0.14], [1, 0.1, 0.4], [0, 1, 0], -0.3), bow: 4, nod: -8 }, 'out'],
    [2.2, {}],
  ],
};
/** Behind the turning umbrella she is gone. */
const swap = {
  seconds: 1.35,
  hits: [0.36, 0.8],
  rows: [
    [0, {}],
    [0.24, { ...SHUT, spin: 160, flare: -8 }],
    [0.36, { ...SHUT, bow: 16, spin: 420, flare: -16 }, 'in'],
    [0.8, { ...SHUT, bow: 16, spin: 900, flare: -16 }, 'line'],
    [1.0, { grip: [0.08, 0.17, 0.1], az: 60, el: 60, bow: -4, nod: 4, spin: 1030, flare: 12 }, 'out'],
    [1.35, { spin: 1080 }],
  ],
};
/** A drop off the rim, a look up, the hand, and a snap of the fingers. */
const banquet = {
  seconds: 3.7,
  hits: [0.45, 2.05],
  rows: [
    [0, {}],
    [0.32, { grip: [0.12, 0.17, 0.09], az: 24, el: 38, nod: -12, look: -14, bow: 5 }],
    [0.55, { grip: [0.12, 0.17, 0.09], az: 24, el: 40, nod: -8, look: -14, bow: 5 }],
    [
      1.15,
      { grip: [0.04, 0.15, 0.09], nod: 20, bow: -7, left: [0.1, 0.1, 0.14], point: [0.8, 0.4, 0.3], palm: [0, 1, 0] },
    ],
    [1.8, { ...RAISED, grip: [0.04, 0.15, 0.09], nod: 8, bow: -4 }],
    [1.96, { ...RAISED, left: [0.12, 0.28, 0.075], grip: [0.04, 0.15, 0.09], nod: 6, bow: -5 }],
    [2.05, { ...RAISED, left: [0.135, 0.255, 0.07], fist: 1, nod: -9, bow: 2 }, 'in'],
    [2.32, { ...RAISED, left: [0.13, 0.25, 0.075], fist: 1, nod: -9, bow: 2, drift: [-26, 0], flare: 10 }],
    [2.9, { ...RAISED, left: [0.12, 0.2, 0.09], fist: 0.6, nod: -4, drift: [-10, 0], flare: 4 }],
    [3.7, {}],
  ],
};
/** She holds the umbrella over herself; what runs off its rim closes round her and dyes her dress. */
const redden = {
  seconds: 2.4,
  rows: [
    [0, {}],
    [0.42, { ...ALOFT, nod: 10, bow: -4 }],
    [1.1, { ...ALOFT, nod: 22, bow: -9, spin: 90, left: [0.09, 0.12, 0.17], point: [0.7, 0.2, 0.7], palm: [0, 1, 0] }],
    [
      1.95,
      {
        ...ALOFT,
        nod: 26,
        bow: -13,
        spin: 260,
        left: [0.07, 0.17, 0.21],
        point: [0.4, 0.5, 0.8],
        palm: [0, 1, 0],
        shake: 0.3,
      },
    ],
    [
      2.15,
      {
        grip: [0.08, 0.2, 0.12],
        az: 0,
        el: 80,
        nod: -20,
        bow: 14,
        spin: 520,
        flare: -12,
        left: [0.1, 0.17, 0.05],
        point: [0, 1, -0.3],
      },
      'in',
    ],
    [
      2.4,
      {
        grip: [0.08, 0.17, 0.08],
        az: 0,
        el: 80,
        nod: -26,
        bow: 18,
        spin: 540,
        flare: -16,
        left: [0.1, 0.17, 0.05],
        point: [0, 1, -0.3],
      },
    ],
  ],
};
/** She comes together in the air over her stairs and sinks to their foot under the umbrella. `x`, `y`: along the
 *  flight, whose foot is at 0. */
const SINKS = { ...ALOFT, nod: -14, bow: 3, ...lefts([0.06, 0.1, 0.18], [0.4, -0.3, 1], [0, -1, 0]) };
const birth = {
  seconds: 6.6,
  hits: [4.95],
  rows: [
    [0, { ...SINKS, x: -0.62, y: 0.95 }],
    [2, { ...SINKS, x: -0.62, y: 0.95, flare: 20 }],
    [2.5, { ...SINKS, x: -0.6, y: 0.9, spin: 60, flare: 22, drift: [6, 0] }, 'in'],
    [4.1, { ...SINKS, x: -0.03, y: 0.15, spin: 300, flare: 18, drift: [-10, 0] }, 'io'],
    [4.32, { ...SINKS, x: 0, y: 0.09, spin: 330, bow: 12, nod: -18, flare: 22 }, 'out'],
    [4.7, { grip: [0.13, 0.16, 0.05], az: 0, el: 44, spin: 350, nod: -20, bow: 10, flare: 4 }],
    // the rim goes up, and there is her face
    [4.95, { grip: [0.05, 0.19, 0.09], az: 130, el: 66, spin: 520, nod: 6, bow: -7, flare: 10 }, 'in'],
    [5.35, { ...OFFERS, grip: [0.045, 0.16, 0.09], az: 145, el: 62, spin: 650, nod: -2, bow: -3 }, 'out'],
    [5.9, { ...OFFERS, left: [0.14, 0.16, 0.16], spin: 700, nod: -5 }],
    [6.6, { spin: 720 }],
  ],
};
export const PALE = {
  Idle: idle,
  Alert: alert,
  Walk: walk,
  Hurt: hurt,
  Stagger: stagger,
  Death: death,
  Talons: talons,
  Shower: shower,
  Summon: summon,
  Swap: swap,
  Banquet: banquet,
  Redden: redden,
  Birth: birth,
};
