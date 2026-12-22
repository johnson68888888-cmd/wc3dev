// How each horde boss leaves its temple: the stage in front of it, and the beats of the clips baked by `tools/rise`.

/** Seconds of the waking clip; it ends with the work order. */
export const WAKE = 5;
/** Seconds in which a ruin, or a cancelled birth, crumbles. */
export const LEAVE = 2.4;
export type RiseSound = 'slam' | 'thump' | 'crash' | 'boom' | 'rupture' | 'crack' | 'groan';
/** Clip, second, what is heard, how hard the ground shakes, and where dust is thrown up (m ahead, m to the right). */
type Cue = readonly [
  clip: 'Wake' | 'Hold' | 'Exit',
  at: number,
  sound: RiseSound,
  power: number,
  dust?: readonly [x: number, z: number],
];
interface Rise {
  /** Metres from the middle of the stage to the spot where the boss comes to rest. */
  field: number;
  /** Cells beyond the doorway where it stands if the ground is clear. */
  apron: number;
  /** Seconds of the impatient loop and of the entrance. */
  hold: number;
  exit: number;
  /** Size (m) of the piece it leaves, and its middle above the ground as a share of that. */
  size: number;
  base: number;
  beats: readonly Cue[];
}
/** The gaoler's chains part, the roof gives way, then the gates. */
export const SNAPS = { R: 2.3, L: 3.3, roof: 4.55, throw: 0.58, gate: 0.66 } as const;
/** When each of the matron's claws comes through the shell. */
export const PIERCE = { a1: 1.7, b0: 2.5, a0: 3.2, b1: 3.8 } as const;
/** When each of the wyrm's heads wakes. */
export const ROUSE = [0.1, 2, 1] as const;
/** Its crust: off the chest as the claws are set, off the back as the wings open. */
export const SHED = { chest: 2.75, wings: 1.0 } as const;
/** The king takes hold of his mace, wrenches it out of the ground, has it by the grip. */
export const DRAW = { grab: 0.95, pull: 1.25, held: 1.8 } as const;

export const RISE = {
  F02: {
    field: 3.3,
    apron: 5,
    hold: 6,
    exit: 4.55,
    size: 6.8,
    base: 0.458,
    beats: [
      ['Wake', 2.24, 'thump', 0.15],
      ['Exit', DRAW.grab, 'thump', 0.15],
      ['Exit', DRAW.pull, 'crash', 0.45, [2.3, 2.1]],
      ['Exit', 2.61, 'boom', 0.5, [2.8, 1.2]],
      ['Exit', 3.55, 'thump', 0.35, [3.3, -1.2]],
      ['Exit', 4.05, 'thump', 0.2, [3.3, 1.2]],
    ],
  },
  F04: {
    field: 3.9,
    apron: 5,
    hold: 3,
    exit: 3.8,
    size: 7.3,
    base: 0.49,
    beats: [
      ['Wake', PIERCE.a1, 'rupture', 0.2],
      ['Wake', PIERCE.b0, 'rupture', 0.2],
      ['Wake', PIERCE.a0, 'rupture', 0.2],
      ['Wake', PIERCE.b1, 'rupture', 0.2],
      ['Exit', 0.16, 'rupture', 0.5],
      ['Exit', 0.62, 'thump', 0.2, [4, 1.9]],
      ['Exit', 0.8, 'thump', 0.2, [4.1, -1.9]],
      ['Exit', 0.98, 'thump', 0.2, [2, 3.5]],
      ['Exit', 1.14, 'thump', 0.2, [2, -3.5]],
      ['Exit', 1.8, 'boom', 0.4, [0.9, 3]],
      ['Exit', 2.62, 'groan', 0.4],
    ],
  },
  F06: {
    field: 1.1,
    apron: 4,
    hold: 3.4,
    exit: 3.6,
    size: 0,
    base: 0,
    beats: [
      ['Wake', ROUSE[0], 'crack', 0.2],
      ['Wake', ROUSE[2], 'crack', 0.2],
      ['Wake', ROUSE[1], 'crack', 0.3],
      ['Wake', SHED.chest, 'crash', 0.3],
      ['Wake', 2.85, 'thump', 0.25, [2.6, 1.3]],
      ['Wake', 3.3, 'thump', 0.3, [2.6, -1.3]],
      ['Exit', SHED.wings, 'crash', 0.6],
      ['Exit', 1.4, 'boom', 0.9, [2.8, 0]],
      ['Exit', 1.6, 'groan', 0.5],
      ['Exit', 2.85, 'thump', 0.2, [-1, 1.4]],
      ['Exit', 3.25, 'thump', 0.2, [-1, -1.4]],
    ],
  },
  F08: {
    field: 4.9,
    apron: 6,
    hold: 2.8,
    exit: 4.2,
    size: 8.4,
    base: 0.369,
    beats: [
      ['Wake', SNAPS.R, 'crack', 0.4],
      ['Wake', SNAPS.L, 'crack', 0.4],
      ['Wake', SNAPS.roof, 'slam', 0.4],
      ['Hold', 0.8, 'slam', 0.3],
      ['Exit', SNAPS.gate, 'crash', 0.9, [3, 0]],
      ['Exit', 1.12, 'boom', 0.5, [3.2, 1.2]],
      ['Exit', 1.54, 'boom', 0.55, [5.1, -1.5]],
      ['Exit', 1.98, 'boom', 0.5, [5.5, 1.2]],
      ['Exit', 2.62, 'groan', 0.4],
    ],
  },
} as const satisfies Record<string, Rise>;
export type RiseId = keyof typeof RISE;
export const riseOf = (id: string): Rise | undefined => (id in RISE ? RISE[id as RiseId] : undefined);
