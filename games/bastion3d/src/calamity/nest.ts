// The nest a calamity grows in: it swells, waits while its way out is blocked, lets the creature out, or is called off.
import { BLD } from '../buildings/buildings.ts';
import { ARENA } from './arena.ts';

/** Seconds of growing, and how long a nest that was called off takes to settle. */
export const GROWS = 5.5;
export const SETTLES = 2.5;
type State = 'none' | 'grow' | 'wait' | 'out' | 'off';
/**
 * `at`: when the state began. The mouth looks along `yaw`; `mouth` metres ahead of the middle the open ground starts.
 */
export const NEST = { state: 'none' as State, at: 0, x: 0, z: 0, yaw: 0, mouth: 17 };

export function nestState(state: State): void {
  if (NEST.state === state) return;
  NEST.state = state;
  NEST.at = ARENA.time;
}
export const nestAge = (now: number): number => now - NEST.at;
/** World point `ahead` metres out of the nest's middle and `right` of it. */
export function nestSpot(ahead: number, right: number): [x: number, z: number] {
  const [s, c] = [Math.sin(NEST.yaw), Math.cos(NEST.yaw)];
  return [NEST.x + s * ahead - c * right, NEST.z + c * ahead + s * right];
}
/** Something built stands in the way out. */
function nestBlocked(): boolean {
  const [s, c] = [Math.sin(NEST.yaw), Math.cos(NEST.yaw)];
  return BLD.some((b) => {
    if (!b?.alive) return false;
    const [dx, dz] = [b.x - NEST.x, b.z - NEST.z];
    const along = dx * s + dz * c;
    return along > 6 && along < NEST.mouth + 9 && Math.abs(dx * c - dz * s) < 4;
  });
}
/** Once a step: grown, it opens as soon as the way is free. */
export function stepNest(): void {
  if (NEST.state === 'grow' && nestAge(ARENA.time) >= GROWS) nestState(nestBlocked() ? 'wait' : 'out');
  else if (NEST.state === 'wait' && !nestBlocked()) nestState('out');
}
