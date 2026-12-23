// What every machine's list of blows is written with: where the muzzle is, where a body is, which moment has passed.
import { groundY } from '../world/heights.ts';
import { Z } from '../zombies/zombies.ts';
import type { Fighter } from './fighter.ts';
import { chest, rowOf } from './war.ts';

export type P3 = [number, number, number];
export interface Acts {
  /** Blow `k` of `clip` lands; `at`: where the fist or muzzle is, in the machine's axes. */
  hit(f: Fighter, clip: string, k: number, at: readonly number[]): void;
  during?(f: Fighter, was: number, t: number): void;
  /** Its own idea of what to do: a place to go, a blow now, or nothing. */
  mind?(f: Fighter): readonly [number, number] | 'blow' | undefined;
  /** A second blow for marks further off. */
  far?: { clip: string; from: number; to: number };
}
/** The world point of `at`, on the ground's height. */
export function muzzleOf(f: Fighter, at: readonly number[]): P3 {
  const [x, y, z] = f.spot(at);
  return [x, y + groundY(f.x, f.z), z];
}
/** Where the titan's hill comes down: on his mark, never at his own feet. */
export function hillFall(f: Fighter): P3 {
  const d = Math.min(9.5, Math.max(5.5, Math.hypot(f.aim.x - f.x, f.aim.z - f.z)));
  const [x, z] = [f.x + Math.sin(f.yaw) * d, f.z + Math.cos(f.yaw) * d];
  return [x, groundY(x, z), z];
}
export const passed = (at: number, was: number, t: number): boolean => was < at && t >= at;
export const body = (id: number): P3 | undefined => {
  const i = rowOf(id);
  return i < 0 ? undefined : [Z.x[i], groundY(Z.x[i], Z.z[i]) + chest(i), Z.z[i]];
};
