// The horde's four helpers on screen: their packed models, gaits, gestures and equipment. Rules: horde-industry.ts.
// The clips are authored by tools/duty; duty.test.ts holds this table against the installed files.
import type { Helper } from './horde-industry.ts';

interface Gait {
  clip: string;
  /** Metres covered by one cycle of the clip. */
  stride: number;
}
interface Gesture {
  clip: string;
  /** Seconds of standing before the first one, and between two. */
  first: number;
  every: number;
}
export interface DutyLook {
  height: number;
  /** Seconds of the death clip after which the body sinks. */
  sink: number;
  walk: Gait;
  /** The gait from `above` m/s. */
  run?: Gait & { above: number };
  /** Loaded twins of the idle and the walk, and the clips that take a load up and set it down: it changes at `at` s. */
  loaded?: { idle: string; walk: Gait; up: { clip: string; at: number }; down: { clip: string; at: number } };
  gesture?: Gesture;
  /** Second of the attack clip in which the blow lands, and the dust it raises. */
  blow: { at: number; dust: number };
  /** Rigid gear and its hand; `cloth` moves on its own bones with clips of the same names. */
  gear: readonly { id: string; cloth?: boolean; load?: boolean }[];
}
export const DUTY: Readonly<Record<Helper, DutyLook>> = {
  H01: {
    height: 1.9,
    sink: 2.5,
    walk: { clip: 'Walk', stride: 1.36 },
    blow: { at: 0.715, dust: 2 },
    gear: [{ id: 'H01T' }],
  },
  H02: {
    height: 1.6,
    sink: 2.5,
    walk: { clip: 'Walk', stride: 1.1 },
    loaded: {
      idle: 'IdleLoaded',
      walk: { clip: 'WalkLoaded', stride: 0.92 },
      up: { clip: 'Load', at: 0.45 },
      down: { clip: 'Unload', at: 0.74 },
    },
    blow: { at: 1.1, dust: 5 },
    gear: [{ id: 'H02L', load: true }],
  },
  H03: {
    height: 1.5,
    sink: 2.5,
    walk: { clip: 'Walk', stride: 1.02 },
    run: { clip: 'Run', stride: 2.6, above: 2.4 },
    gesture: { clip: 'Watch', first: 0.6, every: 6 },
    blow: { at: 0.44, dust: 2 },
    gear: [],
  },
  H04: {
    height: 2.8,
    sink: 2.7,
    walk: { clip: 'Walk', stride: 1.78 },
    gesture: { clip: 'Order', first: 0.8, every: 11 },
    blow: { at: 1.1, dust: 6 },
    gear: [{ id: 'H04W' }, { id: 'H04B', cloth: true }],
  },
};
/** `fade`: seconds from the last pose into a new clip, shorter into a blow or a fall; `turn`: rate at which a smith
 *  turns to the site it works on; `tie`: seconds a load takes to appear; `sink`: m/s; `near`: a body closer to the
 *  camera than this times the crowd's radius keeps its full mesh. */
export const DUTY_VIEW = { fade: 0.22, snap: 0.12, turn: 7, tie: 0.3, sink: 1.5, near: 1.4 } as const;
