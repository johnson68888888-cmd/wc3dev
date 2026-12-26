// Contact paths sampled from the shipped rigs. X points forward, Z to the attacker's left.
import { tr } from '../i18n/t.ts';
import { LEGION_STATS, type LegionId } from './foe-stats.ts';
import { HOST_SKILLS } from './host-skills.ts';
import tracks from './legion-tracks.json' with { type: 'json' };
export interface Strike {
  kind: string;
  time: number;
  /** Launch frame of a projectile, in seconds from the start of this motion. */
  release?: number;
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
type Track = (typeof tracks)[number];
/** Words out of the track file, in the player's language. */
const said = (w: { name: string; text?: string }) => ({ name: tr(w.name), ...(w.text && { text: tr(w.text) }) });
/** The track's clock and contacts with the table's numbers: the basic blow takes its amount from the row. */
function dressed(track: Track): HostType {
  const { name, hp, dmg, range, spd } = LEGION_STATS[track.id as LegionId];
  const own = HOST_SKILLS[track.id];
  const [basic, ...rest] = (track.moves as readonly Technique[]).map((m) => ({
    ...m,
    skill: { ...m.skill, ...said(m.skill) },
  }));
  const plain: Technique = {
    ...basic,
    skill: { ...basic.skill, amount: dmg },
    events: basic.events.map((e) => ({ ...e, amount: dmg })),
    ...own?.blow,
  };
  const more = own?.moves.map((m, i) => ({ ...m, key: 'QWE'[i] })) ?? [];
  return {
    ...track,
    ...{ name, hp, range, speed: spd },
    sight: Math.max(range, ...more.map((m) => m.range ?? 0)),
    height: own?.height ?? track.height,
    passive: own?.passive ?? (track.passive && { name: tr(track.passive.name), text: tr(track.passive.text) }),
    moves: [plain, ...rest, ...more],
  };
}
export const HOST: readonly HostType[] = tracks.map(dressed);
/** By slot, with an entry for 0 (no actor): an index outside an array costs the zombie loops a slow lookup. */
const BY_SLOT: readonly (HostType | undefined)[] = [undefined, ...HOST];
export const hostType = (slot: number): HostType | undefined => BY_SLOT[slot];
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

/** What the legion's blows are worth against a building. */
export const HOST_SIEGE = 0.45;
// Combat and HUD apply the same scaling before armour and wave bonuses.
export const hostDamage = (difficulty: number, siege = false): number =>
  Math.min(1, difficulty * 0.42) * (siege ? HOST_SIEGE : 1);
export function strikeDistance(unit: HostType, e: Strike, reach: number): number {
  if (unit.id === 'F04') return (e.x * reach) / unit.range;
  return unit.boss || e.fix ? e.x : reach;
}
