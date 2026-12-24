// The war of the five calamities as the match remembers it, part of G. Who fights is in calamity/roll.ts, the nests'
// walls are ordinary buildings; this says which is whose, what is bred and when. Plain data.
import type { CalamityKind } from '../data/calamity-nests.ts';
import type { BuildingId } from '../sim/ids.ts';

/** One calamity's nest and fate. */
export interface Cradle {
  kind: CalamityKind;
  /** Where the building stands or is to stand, and which way its mouth looks. */
  x: number;
  z: number;
  yaw: number;
  /** Its building, -1 while there is none. */
  site: BuildingId | -1;
  /** The breeding under way: from when to when; 0: none. */
  start: number;
  due: number;
  /** Share of its life it is born with, less than 1 for one that is driven out before its time. */
  share: number;
  /** Game time of the last blow against what blocks the way out. */
  struck: number;
  /** Everybody has been told of BREED.told up to here. */
  told: number;
  /** The calamity's number (calamity/roll.ts) from its first stir to its death, 0: none; and since when it is out. */
  who: number;
  born: number;
  /** Times it fell, and before when it cannot be bred again. */
  dead: number;
  until: number;
  /** It has fled to its nest once, and is doing so now. */
  fled: boolean;
  flees: boolean;
  /** Side of the city it comes from in the assault (-1: none), and when it sets out from there (0: not yet). */
  lane: number;
  goes: number;
  /** Life its walls have lost since `at` (SEAL.shell). */
  worn: { at: number; got: number };
  /** Its guards, by zombie id. */
  guards: number[];
}
export interface Unsealed {
  /** The player's side has struck down the emperor who held the seal. */
  slain: boolean;
  /** Game time the seal broke, 0: it holds; and who broke it. */
  freed: number;
  by: '' | 'emperor' | 'father';
  /** The father on his knees, by zombie id (0: nobody), since when, and the game time he turned time back (0: not). */
  kneels: number;
  knelt: number;
  rewound: number;
  cradles: Cradle[];
  /** Grief: essence, bone and soul that only breeding may spend. */
  fund: [number, number, number];
  /** The free breeding has been used. */
  gift: boolean;
  /** The last wave came with the seal broken: nothing more is bred. */
  closed: boolean;
  /** Game time the assault was called, the first of them reached its gathering place and they broke in; 0: not. */
  called: number;
  meets: number;
  storms: number;
  /** The great move everybody else waits for or answers: whose, which, where (world), when it lands. */
  toll: { who: number; move: string; x: number; z: number; lands: number } | null;
}
export const freshUnsealed = (): Unsealed => ({
  slain: false,
  freed: 0,
  by: '',
  kneels: 0,
  knelt: 0,
  rewound: 0,
  cradles: [],
  fund: [0, 0, 0],
  gift: false,
  closed: false,
  called: 0,
  meets: 0,
  storms: 0,
  toll: null,
});
export const freshCradle = (kind: CalamityKind, x: number, z: number, yaw: number): Cradle => ({
  kind,
  x,
  z,
  yaw,
  site: -1,
  start: 0,
  due: 0,
  share: 1,
  struck: 0,
  told: 0,
  who: 0,
  born: 0,
  dead: 0,
  until: 0,
  fled: false,
  flees: false,
  lane: -1,
  goes: 0,
  worn: { at: 0, got: 0 },
  guards: [],
});
