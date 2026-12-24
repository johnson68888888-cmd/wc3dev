// What a calamity carries on a map beside its fight: how strong it is made, where it is sent, its way there, whom it
// goes for and whom it has given up. Plain data; a lab's calamity has none. war-mind.ts lives by it.
import { HARD } from '../data/calamity-war.ts';

export interface Post {
  /** World point. */
  x: number;
  z: number;
  /** `hold`: stays near the point and strikes who comes near; `march`: goes there and strikes only who is in its way;
   *  `storm`: goes there and takes whatever is best on the way; `flee`: goes there and strikes nobody. */
  how: 'hold' | 'march' | 'storm' | 'flee';
}
export interface Duty {
  /** Times the life its nature gives it. */
  vigor: number;
  /** Times what its blows do, alone. */
  might: number;
  post: Post;
  /** Waypoints of the way now taken, where it leads, the next of them and when it was planned. */
  way: [number, number][];
  leg: number;
  goal: { x: number; z: number };
  planned: number;
  /** Game times: of the next look round, since when its mark has been out of reach, of the last flinch. */
  look: number;
  since: number;
  /** Nothing but trees stands between it and its mark. */
  sees: boolean;
  flinched: number;
  /** What bars its way, by key, until it is broken; 0: nothing. */
  bars: number;
  /** Victims it leaves alone, by key, until a game time. */
  spurned: Map<number, number>;
  /** Times its usual pace now, and until when it rages. */
  pace: number;
  wrath: number;
  /** Life it has drunk since `at`. */
  drunk: { at: number; got: number };
  /** Life one hero has taken from it since `at`. */
  duel: { at: number; got: number };
  /** Where it last got on, and when. */
  stood: { x: number; z: number; at: number };
  /** It is still growing from the scale of its nest to its own. */
  swells: { from: number; to: number; at: number } | undefined;
}
export const newDuty = (vigor: number, might: number, x: number, z: number, now: number): Duty => ({
  vigor,
  might,
  post: { x, z, how: 'hold' },
  way: [],
  leg: 0,
  goal: { x, z },
  planned: Number.NEGATIVE_INFINITY,
  look: 0,
  since: now,
  sees: false,
  flinched: Number.NEGATIVE_INFINITY,
  bars: 0,
  spurned: new Map(),
  pace: 1,
  wrath: 0,
  drunk: { at: now, got: 0 },
  duel: { at: now, got: 0 },
  stood: { x, z, at: now },
  swells: undefined,
});

/** What of `by` it may drink now, by its table of so much within so long. */
export function sips(duty: Duty, by: number, full: number, now: number): number {
  return ration(duty.drunk, by, full, now, HARD.drinks);
}
/** What of a hero's blow of `by` reaches its life now: nobody cuts one of them down by himself. */
export const duels = (duty: Duty, by: number, full: number, now: number): number =>
  ration(duty.duel, by, full, now, HARD.duel);
/** Of `by`, what may still be taken within this while; `used` keeps count. */
export function ration(
  used: { at: number; got: number },
  by: number,
  full: number,
  now: number,
  { share, within }: { share: number; within: number },
): number {
  if (now - used.at >= within) Object.assign(used, { at: now, got: 0 });
  const got = Math.min(by, Math.max(0, full * share - used.got));
  used.got += got;
  return got;
}
/** Whether a wound makes it start now: on a map a crowd that shoots all the time does not keep it from walking. */
export function flinches(duty: Duty | undefined, now: number): boolean {
  if (!duty) return true;
  if (now - duty.flinched < HARD.flinch) return false;
  duty.flinched = now;
  return true;
}
