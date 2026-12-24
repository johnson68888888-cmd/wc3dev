// The nest a calamity grows in: it swells, waits while its way out is blocked, lets the creature out, or is called off.
import { BLD } from '../buildings/buildings.ts';
import type { CalamityId } from '../data/calamity.ts';
import { ARENA } from './arena.ts';
import { ownX, ownZ } from './lens.ts';

/** Seconds of growing, and how long a nest that was called off takes to settle. */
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
/** `at`: when the state began, `laid`: when the growing did. The mouth looks along `yaw`. */
export const NEST = {
  id: 'M33' as CalamityId,
  state: 'none' as State,
  at: 0,
  laid: 0,
  x: 0,
  z: 0,
  yaw: 0,
  mouth: 17,
  waits: 0,
  stands: 0,
};
/** Builds the nest of `id` behind (x, z). */
export function layNest(id: CalamityId, x: number, z: number, yaw: number): void {
  const { back, ...own } = NESTS[id];
  Object.assign(NEST, own, { id, yaw, x: x - Math.sin(yaw) * back, z: z - Math.cos(yaw) * back });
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
/** Something built stands in the way out. */
function nestBlocked(): boolean {
  const [s, c] = [Math.sin(NEST.yaw), Math.cos(NEST.yaw)];
  return BLD.some((b) => {
    if (!b?.alive) return false;
    const [dx, dz] = [ownX(b.x) - NEST.x, ownZ(b.z) - NEST.z];
    const along = dx * s + dz * c;
    return along > 6 && along < NEST.mouth + 9 && Math.abs(dx * c - dz * s) < 4;
  });
}
/** Once a step: grown, it opens as soon as the way is free. */
export function stepNest(): void {
  if (NEST.state === 'grow' && nestAge(ARENA.time) >= GROWS) nestState(nestBlocked() ? 'wait' : 'out');
  else if (NEST.state === 'wait' && !nestBlocked()) nestState('out');
}
