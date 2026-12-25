// Contact paths sampled from the shipped rigs. X points forward, Z to the attacker's left.
import { HOST_SKILLS } from './host-skills.ts';
import tracks from './legion-tracks.json' with { type: 'json' };
export interface Strike {
  kind: string;
  time: number;
  x: number;
  z: number;
  r: number;
  amount: number;
  once?: number;
  inner?: number;
  stop?: number;
  head?: number;
  push?: number;
  pull?: number;
  draw?: number;
  radial?: number;
  stack?: number;
  lift?: number;
  /** `x` counts from the actor, not from where it aimed. */
  fix?: number;
  /** A fan: only what lies within this cosine of the way it faces. */
  arc?: number;
  /** Hits only the soldier nearest its middle. */
  single?: number;
  /** Damage share against somebody below ELITE.low health. */
  low?: number;
  /** Drags the target to this many metres before the actor. */
  haul?: number;
  /** Left on whoever it hits: damage a second, seconds slowed, seconds silenced, armour points broken. */
  bleed?: number;
  bind?: number;
  hush?: number;
  sunder?: number;
  /** Left on the ground: damage of each tick of a pool, of each ghost fire that follows. */
  pool?: number;
  /** The pool burns. */
  fire?: 1;
  wisps?: number;
}
export interface Technique {
  key: string;
  index: number;
  duration: number;
  skill: { name: string; amount: number; cd?: number; text?: string };
  events: readonly Strike[];
  /** Its own reach when it has one, and how near is too near for it. */
  range?: number;
  near?: number;
  /** Only against soldiers; `pick`: at the farthest one in reach. */
  troops?: number;
  pick?: number;
  /** The actor crosses to its target between these seconds. */
  rush?: readonly [number, number];
  /** [second, metres off the ground] and [second, share of the clip], in order. */
  lift?: readonly (readonly [number, number])[];
  beat?: readonly (readonly [number, number])[];
  /** What legion/elite-skills.mjs draws for it, in place of the plain blow. */
  fx?: string;
}
export interface HostType {
  id: string;
  name: string;
  /** The hall that raises it; the two whom the horde brings with it have none. */
  site?: string;
  title: string;
  height: number;
  stride: number;
  range: number;
  /** How far it looks for somebody to strike: its longest reach. */
  sight: number;
  speed: number;
  hp: number;
  boss: boolean;
  passive?: { name: string; text: string };
  moves: readonly Technique[];
}
/** The tracks measure how far a blow goes; those who strike with their own limbs stop this much (m) further off, at
 *  the victim's skin and not at the middle of its body. */
const SKIN = 0.3;
const BY_HAND = new Set(['U01', 'U03', 'U04', 'S02', 'S04', 'S06', 'E02', 'E04', 'C02']);
const dressed = (track: Omit<HostType, 'sight'>): HostType => {
  const raw = BY_HAND.has(track.id) ? { ...track, range: track.range + SKIN } : track;
  const own = HOST_SKILLS[raw.id];
  const u = { ...raw, sight: Math.max(raw.range, ...(own?.moves ?? []).map((m) => m.range ?? 0)) };
  if (!own) return u;
  const more = own.moves.map((m, i) => ({ ...m, key: 'QWE'[i] }));
  return {
    ...u,
    height: own.height ?? u.height,
    passive: own.passive,
    moves: [...u.moves.map((m) => ({ ...m, ...own.blow })), ...more],
  };
};
export const HOST: readonly HostType[] = tracks.map(dressed);
export const hostType = (slot: number): HostType | undefined => HOST[slot - 1];
export const HOST_WEAPONS: Record<string, string> = { F02: 'W03', U05: 'W01', E02: 'W02', C01: 'W04' };
export interface HostState {
  move: number;
  ready: number[];
  reach: number;
  hits: number[];
  count: number;
  marks: Record<number, { until: number; count: number; tick: number }>;
  after: Aftermath[];
  /** The ground a leap still has to cross. */
  leap?: [number, number];
}
/** A blast still to come; `kind` and `from` (when it began) are for the eye. */
export interface Aftermath {
  x: number;
  z: number;
  time: number;
  r: number;
  amount: number;
  kind?: 'pool' | 'fire' | 'wisp';
  from?: number;
  /** Gone off already. */
  spent?: number;
}

// Combat and HUD apply the same scaling before armour and wave bonuses.
export const hostDamage = (difficulty: number, siege = false): number =>
  Math.min(1, difficulty * 0.42) * (siege ? 0.45 : 1);
export function strikeDistance(unit: HostType, e: Strike, reach: number): number {
  if (unit.id === 'F04') return (e.x * reach) / unit.range;
  return unit.boss || e.fix ? e.x : reach;
}
