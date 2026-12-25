// What dresses the ground of the neutral domains between their houses: broken columns, charred trees, coral, lamps.
// Each has a solid foot (world/scenario/domain-dress.ts puts them down, world/dress-view.ts draws them).
import type { DomainId } from './domains.ts';

/** What gives light on it: embers in the cracks, a pale or a violet stone. */
type Glow = 'ember' | 'pale' | 'violet';
interface Dressing {
  /** Radius of each solid foot, m, and where the feet are if not in the middle. */
  readonly foot: number;
  readonly feet?: readonly (readonly [x: number, z: number])[];
  readonly glow?: Glow;
}
export const DRESSING = {
  basalt: { foot: 1.9, glow: 'ember' },
  charred: { foot: 1.4, glow: 'ember' },
  ribs: { foot: 2.9 },
  lavaarch: {
    foot: 1.4,
    feet: [
      [0, -2.7],
      [0, 2.7],
    ],
    glow: 'ember',
  },
  stump: { foot: 2 },
  menhir: { foot: 1.2 },
  mushroom: { foot: 1.2 },
  bramble: { foot: 1.3 },
  pillar: { foot: 1.5 },
  coral: { foot: 1.6 },
  anchor: { foot: 1.8 },
  clam: { foot: 1.1 },
  column: { foot: 1.4 },
  statue: { foot: 1 },
  wreck: { foot: 2.7 },
  lamp: { foot: 0.8, glow: 'pale' },
  starlamp: { foot: 0.7, glow: 'violet' },
  lectern: { foot: 0.9 },
  amethyst: { foot: 1.4, glow: 'violet' },
  orrery: { foot: 1.4 },
} as const satisfies Record<string, Dressing>;
export type DressId = keyof typeof DRESSING;

/** As on the plan of the camp (domains.ts): metres across and towards the gate, degrees it is turned, and its size. */
export type DressPost = readonly [what: DressId, across: number, ahead: number, turn: number, size?: number];
/** Both sides of the way from the gate alike. */
const both = (what: DressId, across: number, ahead: number, turn: number, size = 1): readonly DressPost[] => [
  [what, -across, ahead, turn, size],
  [what, across, ahead, -turn, size],
];
export const DOMAIN_DRESS: Readonly<Record<DomainId, readonly DressPost[]>> = {
  canyon: [
    ['lavaarch', 13, -26, 65],
    ['basalt', -12, -26, 0],
    ['basalt', 30, 3, 140, 0.85],
    ['basalt', -29, 4, 60, 0.75],
    ['charred', -11, -11, 30],
    ['charred', 11, -13, 200, 0.85],
    ['charred', -19, 24, 110, 0.9],
    ['ribs', 10, 11, -35],
    ['ribs', -9, 14, 120, 0.75],
    ['basalt', 27, 16, 220, 0.6],
  ],
  grove: [
    ...both('menhir', 10, -10, 45),
    ...both('menhir', 11, 5, 135, 0.9),
    ['stump', 12, -25, 0],
    ['stump', -28, 5, 130, 0.75],
    ['mushroom', -12, -26, 0],
    ['mushroom', 28, 5, 80, 0.9],
    ['mushroom', -14, 21, 200, 0.7],
    ['bramble', 16, 24, 20, 1.4],
    ['bramble', -17, 25, 160, 1.3],
    ['bramble', 28, 13, 250, 1.2],
  ],
  court: [
    ...both('pillar', 9, -1, 20),
    ...both('pillar', 9, 11, 200, 0.85),
    ['anchor', 23, -16, 40],
    ['coral', -14, -21, 0],
    ['coral', 13, 22, 120, 0.9],
    ['coral', 27, 6, 60, 1.1],
    ['coral', -27, 5, 200, 0.8],
    ['clam', -22, -14, 45],
    ['clam', -11, 23, 160, 0.85],
  ],
  sky: [
    ...both('statue', 11, -8, 0),
    ...both('lamp', 8, 1, 0),
    ...both('lamp', 8, 11, 0),
    ...both('lamp', 8, 21, 0),
    ...both('column', 28, -13, 30),
    ...both('column', 31, 6, 140, 0.85),
    ['wreck', 13, 28, 70, 0.9],
    ['wreck', -14, 27, 200, 0.7],
  ],
  arcane: [
    ...both('starlamp', 8, -9, 0),
    ...both('starlamp', 8, 1, 0),
    ...both('starlamp', 8, 11, 0),
    ...both('starlamp', 8, 21, 0),
    ['orrery', -13, -25, 20],
    ['orrery', -11, 29, 70, 0.8],
    ['lectern', 12, -24, -20],
    ['lectern', 24, 21, 200],
    ['lectern', -16, 5, 90],
    ['amethyst', -31, 1, 0],
    ['amethyst', 31, 1, 100, 0.9],
    ['amethyst', -20, 21, 220, 0.8],
  ],
};
/** The same for the outlying corner that a small map has. */
export const MARCH_DRESS: Readonly<Partial<Record<DomainId, readonly DressPost[]>>> = {
  canyon: [
    ['basalt', -16, 5, 0, 0.75],
    ['charred', 16, 5, 90, 0.8],
    ['charred', 2, -16, 0, 0.7],
  ],
  grove: [
    ['menhir', 0, -16, 0, 0.9],
    ['stump', -16, 5, 0, 0.7],
    ['mushroom', 16, 5, 90, 0.8],
  ],
};
/** Metres a thing keeps from a house's walls and from whoever sleeps in the open, how far from its post it may stand,
 * and how much of its size its seat in the
 *  ground hides. */
export const DRESS_ROOM = { house: 2, bed: 3, stray: 4, sink: 0.03 } as const;
/**
 * Light of its glowing parts by kind (`rich`: the colours that tell them from the rest, `from` how much), and the
 * metres at which the fine model gives way and the last is left out.
 */
export const DRESS_LOOK = {
  glow: {
    ember: { tone: [3.6, 0.8, 0.12], rich: [1, 0, -1], from: 0.05 },
    pale: { tone: [0.75, 1.5, 2.1], rich: [-1, 0, 1], from: 0.05 },
    violet: { tone: [0.95, 0.42, 2.2], rich: [0, -1, 1], from: 0.05 },
  },
  breath: 0.2,
  rate: 0.9,
  fine: 75,
  last: 300,
  cell: 64,
} as const;
