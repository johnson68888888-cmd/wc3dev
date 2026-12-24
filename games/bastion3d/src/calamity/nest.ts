// The nests the calamities grow in. Each swells, waits while its way out is blocked, lets the creature out, or is
// called off. A nest is plain data; whoever steps or draws one makes it the present one (`at`).
import { BLD } from '../buildings/buildings.ts';
import type { CalamityId } from '../data/calamity.ts';
import { ARENA } from './arena.ts';
import { LENS, type Lens, ownX, ownZ, through } from './lens.ts';

/** Seconds of its last and visible growing, and how long a nest that was called off takes to settle. */
export const GROWS = 5.5;
export const SETTLES = 2.5;
type State = 'none' | 'grow' | 'wait' | 'out' | 'off';
/** `mouth` metres ahead of a nest's middle the open ground starts; its creature waits `waits` ahead of it, and what
 *  needs a place to come out to `stands` there at the end. `back`: how far behind the den the lab puts it. */
const NESTS = {
  M33: { mouth: 17, waits: 0, stands: 17, back: 6 },
  K24: { mouth: 16.8, waits: 8.1, stands: 19.4, back: 17 },
  // he comes down out of the air, over the stairs
  N01: { mouth: 23, waits: 0, stands: 29.4, back: 20 },
  N02: { mouth: 23, waits: 0, stands: 29.4, back: 20 },
  // down her stairs, whose foot is 28 metres out
  V12: { mouth: 28.5, waits: 0, stands: 34, back: 24 },
  V13: { mouth: 28.5, waits: 0, stands: 34, back: 24 },
  // out over the ramp, down before its foot
  R01: { mouth: 30.5, waits: 0, stands: 33, back: 24 },
} as const satisfies Record<CalamityId, object>;
/** Metres ahead of the matriarch's nest the ground opens for her. */
export const HATCH = 26;
/** `at`: when the state began; growing begins `GROWS` before the nest is due, however long it has been breeding.
 *  `laid`: when the last growing did. The mouth looks along `yaw`. */
export interface Nest {
  id: CalamityId;
  lens: Lens;
  state: State;
  at: number;
  laid: number;
  x: number;
  z: number;
  yaw: number;
  mouth: number;
  waits: number;
  stands: number;
  /** What stands in its way out: from 6 to `reach` metres ahead, `half` to each side. */
  reach: number;
  half: number;
  /** On a map: its building, and when it broke out of the ground and when it sinks back. */
  site?: number;
  rose?: number;
  sinks?: number;
}
/** A nest of `id` at (x, z), nothing in it yet. */
export function newNest(id: CalamityId, x: number, z: number, yaw: number): Nest {
  const { mouth, waits, stands } = NESTS[id];
  return { id, lens: LENS, state: 'none', at: 0, laid: 0, x, z, yaw, mouth, waits, stands, reach: mouth + 9, half: 4 };
}
/** Every nest there is. */
export const LAIRS: Nest[] = [];
/** The present one. */
export let NEST: Nest = newNest('M33', 0, 0, 0);
function useNest(nest: Nest): Nest {
  NEST = nest;
  return nest;
}
/** Runs `run` with `nest` for the present one, through its lens. */
export function inNest<T>(nest: Nest, run: () => T): T {
  const before = NEST;
  NEST = nest;
  try {
    return through(nest.lens, run);
  } finally {
    NEST = before;
  }
}
/** Builds the lab's nest of `id` behind (x, z). */
export function layNest(id: CalamityId, x: number, z: number, yaw: number): Nest {
  const { back } = NESTS[id];
  const nest = useNest(newNest(id, x - Math.sin(yaw) * back, z - Math.cos(yaw) * back, yaw));
  LAIRS.push(nest);
  return nest;
}

export function nestState(state: State): void {
  if (NEST.state === state) return;
  NEST.state = state;
  NEST.at = ARENA.time;
  if (state === 'grow') NEST.laid = ARENA.time;
}
export const nestAge = (now: number): number => now - NEST.at;
/** World point `ahead` metres out of the nest's middle and `right` of it. */
export function nestSpot(ahead: number, right: number): [x: number, z: number] {
  const [s, c] = [Math.sin(NEST.yaw), Math.cos(NEST.yaw)];
  return [NEST.x + s * ahead - c * right, NEST.z + c * ahead + s * right];
}
/** The widow's stairs: metres out at which they begin and end, and how high the door lies. */
const STAIRS = { from: 15, to: 28.5, high: 8.1 } as const;
/** How high the floor of her court is at (x, z). */
export function nestFloor(x: number, z: number): number {
  const out = (x - NEST.x) * Math.sin(NEST.yaw) + (z - NEST.z) * Math.cos(NEST.yaw);
  return STAIRS.high * Math.min(1, Math.max(0, (STAIRS.to - out) / (STAIRS.to - STAIRS.from)));
}
/** What is built in the present nest's way out. */
export function inTheWay(): typeof BLD {
  const [s, c] = [Math.sin(NEST.yaw), Math.cos(NEST.yaw)];
  return BLD.filter((b) => {
    if (!b?.alive) return false;
    const [dx, dz] = [ownX(b.x) - NEST.x, ownZ(b.z) - NEST.z];
    const along = dx * s + dz * c;
    if (b.id === NEST.site) return false;
    const aside = Math.sqrt(b.cells.length) / 2 / LENS.k;
    return (
      along > 6 &&
      along - (NEST.site === undefined ? 0 : aside) < NEST.reach &&
      Math.abs(dx * c - dz * s) - (NEST.site === undefined ? 0 : aside) < NEST.half
    );
  });
}
const blocked = (): boolean => inTheWay().length > 0;
/** Once a step for the present nest: grown, it opens as soon as the way is free. */
export function stepNest(): void {
  if (NEST.state === 'grow' && nestAge(ARENA.time) >= GROWS) nestState(blocked() ? 'wait' : 'out');
  else if (NEST.state === 'wait' && !blocked()) nestState('out');
}
