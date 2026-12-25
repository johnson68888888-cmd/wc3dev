// What the cast pages of the lab need to know about an actor.
import { BLD, bDestroy } from '../buildings/buildings.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { uClear } from '../units/units.ts';
import { zClear } from '../zombies/zombies.ts';

/** The small coast that the first page, the cast pages and their tests share. */
export const LAB_MAP = {
  ...DEFAULT_MAP,
  seed: 21,
  size: 'small',
  water: 'sea',
  relief: 'flat',
  trees: 'sparse',
  fog: 'off',
} as const satisfies Partial<typeof DEFAULT_MAP>;
/** Where the actor stands: open, level ground on the lab's map, away from its neutral domains and what dresses them. */
export const SPOT = { x: -18, z: -24 };

export interface Drill {
  name: string;
  /** The shelf it stands on; a page whose drills name none has no shelves. */
  shelf?: string;
  /** `seconds`: game time until the round starts again. `near`: the camera comes this close and follows the hero. */
  moves: readonly { name: string; seconds: number; near?: number }[];
  /** Orbit distance, height aimed at, yaw, pitch, and how far right of the actor the camera looks (m). */
  view: readonly [r: number, rise: number, yaw: number, pitch: number, ahead: number];
  /** Puts the actor into a fresh, empty match. */
  enter(): void;
  /** Sets up a new round and starts move `k`. */
  play(k: number): void;
  step?(): void;
  /** Whom the camera follows; without it a close camera follows the hero. */
  focus?(): { x: number; z: number };
}

/** A new match with nobody on the map and no wave on its way. */
export function emptyField(): void {
  G.nextWave = 1e9;
  G.camps = [];
  G.runes.length = 0;
  zClear();
  uClear();
  // a nest beside the spot stands between the actor and the camera
  for (const b of BLD) if (b?.alive && b.f !== HUMAN && Math.hypot(b.x - SPOT.x, b.z - SPOT.z) < 18) bDestroy(b, true);
}
