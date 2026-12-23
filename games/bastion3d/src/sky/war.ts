// The sky forge's war as plain data: its clock, everything in flight, every flash and blast with its time, the blows
// still to come and the crowd that hangs in the air. All of it is saved (state.ts); no rules and no drawing here.

import type { AtkType } from '../data/damage.ts';

/** Who strikes: his faction, his number in the roster (0: a tower or a hall), his own key as a foe (0: none) and what
 *  kind of blow it is. */
export interface By {
  readonly atk: AtkType;
  readonly f: number;
  readonly who: number;
  readonly key: number;
}
export interface Force {
  /** Metres it throws them, away from the middle or along the blow. */
  push?: number;
  stun?: number;
  /** Share of the blow left at the rim. */
  rim?: number;
  /** Struck already (keys): nobody is struck twice. Several blows of one move share the set, in a save too. */
  struck?: Set<number>;
}
/** A blow that lands later, as data: deeds.ts carries it out. */
export type LateBlow =
  | { do: 'blast'; x: number; z: number; r: number; dmg: number; f?: Force }
  | { do: 'rake'; x: number; z: number; yaw: number; from: number; to: number; half: number; dmg: number; f?: Force }
  | { do: 'sector'; x: number; z: number; yaw: number; r: number; half: number; dmg: number; f?: Force }
  | { do: 'wound'; key: number; dmg: number }
  /** Pressure or heat that breaks out of the ground. */
  | { do: 'geyser'; x: number; z: number; size: number; dmg: number; f?: Force }
  /** A sealed foe calls its bolt. */
  | { do: 'bolt'; key: number; dmg: number }
  /** A hanging blade comes down on its foe, or where he was. */
  | { do: 'pin'; key: number; x: number; z: number; dmg: number }
  /** The sun draws in whoever is near. */
  | { do: 'draw'; x: number; z: number; dmg: number }
  /** The sun rolls on under its master's hand. */
  | { do: 'roll'; dmg: number }
  | { do: 'aftershock'; x: number; z: number; yaw: number; dmg: number }
  | { do: 'ember'; x: number; z: number; dmg: number };
interface Due {
  at: number;
  by: By;
  deed: LateBlow;
}

type ShotKind = 'shell' | 'sabot' | 'rocket' | 'rain' | 'siege' | 'sting';
export interface Shot {
  kind: ShotKind;
  /** Where it left, where it is going, where it is. */
  from: readonly [number, number, number];
  to: [number, number, number];
  x: number;
  y: number;
  z: number;
  /** Way it flies, a unit vector. */
  vx: number;
  vy: number;
  vz: number;
  t: number;
  life: number;
  /** Foe it follows (units/foes.ts key), 0: a point. */
  mark: number;
  readonly by: By;
  dmg: number;
  splash: number;
  seed: number;
  readonly struck: Set<number>;
}
type NoteKind =
  | 'muzzle'
  | 'spin'
  | 'tracer'
  | 'boom'
  | 'pock'
  | 'rail'
  | 'fork'
  | 'chain'
  | 'lance'
  | 'lift'
  | 'doom'
  | 'spark'
  | 'cave'
  | 'fist'
  | 'quake'
  | 'fulgur'
  | 'scythes'
  | 'rend'
  | 'gale'
  | 'mend'
  | 'nova'
  | 'burst'
  | 'dent'
  | 'cut'
  | 'seal'
  | 'verdict'
  | 'leap'
  | 'pulse'
  | 'rift'
  | 'starfire'
  | 'gnash'
  | 'crown'
  | 'slash'
  | 'parting'
  | 'crush'
  | 'dig'
  | 'shatter'
  | 'shock'
  | 'squall'
  | 'geyser'
  | 'furrow'
  | 'maul'
  | 'launch'
  | 'crater'
  | 'cleft'
  | 'weightless'
  | 'slam'
  | 'supernova'
  | 'aftershock'
  | 'sunk'
  | 'night'
  | 'unveil';
/** Something that happened, drawn from its age. `path`: x, y, z triples it runs along. */
export interface Note {
  kind: NoteKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  at: number;
  size: number;
  seed: number;
  path: readonly number[];
}
const LIFE = 7.5;
export const WAR = {
  time: 0,
  shots: [] as Shot[],
  notes: [] as Note[],
  due: [] as Due[],
  /** Crowds taken off the ground (keys), and since when (lifted.ts). */
  lifts: [] as { at: number; keys: Set<number> }[],
  /** Everything dealt since the round began. */
  dealt: 0,
  felled: 0,
  /** Life given back to machines. */
  mended: 0,
  serial: 1,
};
/** A number nobody else has had in this war. */
export const nextSerial = (): number => WAR.serial++;
/** Lands `deed` in `wait` seconds, unless the round ends first. */
export function later(wait: number, by: By, deed: LateBlow): void {
  WAR.due.push({ at: WAR.time + wait, by, deed });
}
export function clearWar(): void {
  WAR.shots.length = WAR.notes.length = WAR.due.length = WAR.lifts.length = 0;
  WAR.dealt = WAR.felled = WAR.mended = 0;
}
export function note(
  kind: NoteKind,
  x: number,
  y: number,
  z: number,
  yaw: number,
  size: number,
  path: readonly number[] = [],
): void {
  WAR.notes.push({ kind, x, y, z, yaw, size, path, at: WAR.time, seed: (WAR.serial++ * 7) % 997 });
}
export function forget(): void {
  if (WAR.notes.length && WAR.time - WAR.notes[0].at >= LIFE)
    WAR.notes = WAR.notes.filter((n) => WAR.time - n.at < LIFE);
}
