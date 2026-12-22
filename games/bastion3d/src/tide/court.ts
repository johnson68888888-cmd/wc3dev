// The sunken court in a match: who of it stands on the field, what each is doing, and the water they have set loose.

import type { FactionId } from '../data/factions.ts';
import type { CourtId } from '../data/tide.ts';
import type { Soldier } from '../units/units.ts';

export type Move = 'blow' | 'eddy' | 'walls' | 'veil' | 'depths' | 'slam' | 'mend' | 'pierce' | 'shear' | 'mines';
/** One fighter. Clocks in seconds. */
export interface Member {
  s: Soldier;
  id: CourtId;
  /** What it is in the middle of, its clip and how far in; '' between two moves. */
  move: Move | '';
  clip: string;
  t: number;
  /** Beats of the clip already struck. */
  beats: number;
  /** Where the move is aimed, and at whom (foes.ts key). */
  x: number;
  z: number;
  mark: number;
  wait: Partial<Record<Move, number>>;
  /** Seconds it has stood still, and since its last wound. */
  still: number;
  hurt: number;
  hp: number;
  /** The next claw is the left one. */
  left: boolean;
  /** Out of its hand: the spear flies, and is back at this second of the clip. */
  thrown: number;
  veil: number;
  veilT: number;
  /** Where the veil was struck last: bearing and age of up to six dents. */
  dents: { yaw: number; t: number }[];
  /** Id of the zombie row that takes the wounds of a hostile one; 0: none. */
  proxy: number;
  /** A guard of a map: that row walks and suffers for it (wild.ts). */
  wild: boolean;
  dead: number;
}
export type CastKind =
  | 'lance'
  | 'pearl'
  | 'spear'
  | 'pierce'
  | 'arc'
  | 'mine'
  | 'mend'
  | 'slam'
  | 'eddy'
  | 'walls'
  | 'spill'
  | 'backflow'
  | 'depths';
/** Water at work in the world. `t` is its own clock; it outlives its caster once it is `loose`. */
export interface Cast {
  serial: number;
  kind: CastKind;
  by: Member;
  f: FactionId;
  t: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vy: number;
  vz: number;
  /** Second of `t` at which it landed, went off or was cut short; -1 while it runs. */
  end: number;
  cut: boolean;
  loose: boolean;
  stage: number;
  /** Foes already struck in this stage. */
  struck: Set<number>;
  /** Points it leapt through: x, y, z, second. */
  path: number[];
  size: number;
}
/** A splash, a heal, a wound: shown once by the view and the debug layer. */
export interface Splash {
  serial: number;
  kind: 'hit' | 'burst' | 'heal' | 'stun' | 'sunder' | 'mark' | 'boom' | 'ring' | 'block' | 'cast';
  at: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  n: number;
  by: CourtId;
}
const KEEP = 96;
export const TIDES = {
  members: [] as Member[],
  casts: [] as Cast[],
  splashes: [] as Splash[],
  /** Tide marks on foes: key -> hits so far and when they run dry. */
  marks: new Map<number, { n: number; until: number }>(),
  serial: 1,
  /** The lab's choice: only this move of this fighter is ready. */
  only: '' as Move | '' | 'none',
  time: 0,
  /** Zombie rows (by id) that only stand there: the lab's dummies. */
  held: new Set<number>(),
};

/** Forgets everyone and drains every drop. */
export function clearTides(): void {
  TIDES.members.length = 0;
  TIDES.casts.length = 0;
  TIDES.splashes.length = 0;
  TIDES.marks.clear();
  TIDES.held.clear();
  TIDES.only = '';
}
export const memberOf = (s: Soldier): Member | undefined => TIDES.members.find((m) => m.s === s);

export function join(s: Soldier, id: CourtId, proxy = 0): Member {
  const m: Member = {
    s,
    id,
    move: '',
    clip: '',
    t: 0,
    beats: 0,
    x: s.x,
    z: s.z,
    mark: 0,
    wait: {},
    still: 0,
    hurt: 9,
    hp: s.hp,
    left: false,
    thrown: 0,
    veil: 0,
    veilT: 0,
    dents: [],
    proxy,
    wild: false,
    dead: 0,
  };
  TIDES.members.push(m);
  return m;
}
export function splash(kind: Splash['kind'], by: Member, x: number, y: number, z: number, n = 0, yaw = 0): void {
  const list = TIDES.splashes;
  if (list.length >= KEEP) list.shift();
  list.push({ serial: TIDES.serial++, kind, at: TIDES.time, x, y, z, yaw, n, by: by.id });
}
export function cast(kind: CastKind, by: Member, x: number, z: number, yaw: number, more: Partial<Cast> = {}): Cast {
  const c: Cast = {
    serial: TIDES.serial++,
    kind,
    by,
    f: by.s.f,
    t: 0,
    x,
    y: 0,
    z,
    yaw,
    vx: 0,
    vy: 0,
    vz: 0,
    end: -1,
    cut: false,
    loose: false,
    stage: 0,
    struck: new Set(),
    path: [],
    size: 1,
    ...more,
  };
  TIDES.casts.push(c);
  return c;
}
