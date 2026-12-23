// What every calamity has: its clips as the bakes wrote them, its body and the table of its moves.
import clips from './calamity-clips.json' with { type: 'json' };

export interface CalamityClip {
  seconds: number;
  stride?: number;
  /** Metres it comes to stand ahead of the hole it rose from. */
  leap?: number;
  hits?: readonly number[];
  /** Metres ahead, up and to the right of it where the mouth or the claw is at each hit. */
  at?: readonly (readonly number[])[];
}
/** Those who serve one of them have clips of their own, but no place among them. */
export type ServantId = 'R21' | 'R22' | 'R25';
export type CalamityId = Exclude<keyof typeof clips, ServantId>;
export function calamityClip(id: CalamityId | ServantId, clip: string): CalamityClip {
  const c = (clips[id] as Record<string, CalamityClip>)[clip];
  if (!c) throw Error(`${id} has no clip ${clip}`);
  return c;
}
export interface CalamityMove {
  name: string;
  note: string;
  /** Seconds until it may be used again. */
  wait: number;
}
/** Distances in metres, `turn` in radians a second. */
export interface Nature {
  id: CalamityId;
  name: string;
  hp: number;
  speed: number;
  turn: number;
  /** The body men cannot walk through: from `tail` behind to `head` ahead, `body` to each side. */
  trunk: { tail: number; head: number; body: number };
  sight: number;
  /** Seconds between two moves. */
  rest: number;
  /** How close it goes to strike. */
  close: number;
  /** World metres to one of those it was choreographed in, which all its tables are in. */
  scale: number;
  /** Height of its life bar. */
  tall: number;
  /** Clips that enough wounds break off (never its great move), and the second at which the lab breaks one of them. */
  frail: readonly string[];
  broken: { move: string; at: number };
  moves: Readonly<Record<string, CalamityMove>>;
}
/** Wounds within one long cast, as a share of its life, that break it off. */
export const BREAK = 0.045;
