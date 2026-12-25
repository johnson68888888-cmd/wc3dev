// How the skills of the horde's elites and troops are written down (host-skills.ts, host-troops.ts).
import type { Strike, Technique } from './legion.ts';

type Extra = Partial<Omit<Strike, 'kind' | 'time' | 'amount' | 'r'>>;
export type HostMove = Omit<Technique, 'key'>;
export interface HostSkills {
  height?: number;
  passive?: { name: string; text: string };
  /** Said of the basic blow besides its track. */
  blow?: Pick<Technique, 'fx' | 'beat'>;
  moves: readonly HostMove[];
}
/** A blow at the spot aimed for, `r` metres round it. */
export const blowAt = (time: number, r: number, amount: number, more: Extra = {}): Strike => ({
  kind: 'strike',
  time,
  x: 0,
  z: 0,
  r,
  amount,
  ...more,
});
/** A blow `x` metres ahead of the actor, wherever its target stands. */
export const blowAhead = (
  kind: string,
  time: number,
  x: number,
  r: number,
  amount: number,
  more: Extra = {},
): Strike => ({ ...blowAt(time, r, amount, more), kind, x, fix: 1 });
/** The clips every body brings besides standing, walking and dying. */
export const CLIP = { swing: 2, cast: 3 } as const;
/** What their blows leave: armour broken at the most and for how long, the pace of a soldier slowed, and a pool's
 *  reach and bites. */
export const HOST_AILMENT = {
  sunder: { most: 6, time: 5 },
  bind: 0.6,
  pool: { ticks: 6, every: 0.5, r: 2.25 },
} as const;
