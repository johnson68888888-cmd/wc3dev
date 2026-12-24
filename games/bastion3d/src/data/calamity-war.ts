// The war of the five calamities in a match, one table: how the seal breaks, what breeding costs and takes, how hard
// they are and how they fight together. Rows of five go by difficulty, easy to hell. design/calamity-war.md explains.
import type { CalamityId } from './calamity.ts';
import type { CalamityKind } from './calamity-nests.ts';
import { price } from './horde-sites.ts';

/** How the five come back. */
export const SEAL = {
  /** Share of its walls a nest can lose within so many seconds, whoever beats on them. */
  shell: { share: 0.032, within: 2 },
  /** Seconds a nest takes to break out of the ground, and to sink into it. */
  rises: 5,
  sinks: 4,
  /** Metres: between two nests, from the command centre, from a player's building, from a camp or a landmark. */
  apart: 44,
  city: 48,
  walls: 14,
  camp: 13,
  /** Spots weighed for each nest. */
  spots: 32,
} as const;
/** Breeding, by difficulty. `first`: seconds from the seal to the first of them; `all`: to the fifth when nobody
 *  interferes; `each`: one breeding; `slots`: how many at a time. */
export const BREED = {
  slots: [1, 2, 3, 4, 5],
  first: [300, 240, 180, 150, 120],
  each: [240, 210, 180, 150, 120],
  all: [1500, 1140, 840, 660, 480],
  price: price(560, 240, 160),
  /** Share of the grief that each standing nest brings in; the rest comes by itself. */
  perNest: 0.08,
  /** So many times the price of a breeding the grief may pile up. */
  hoard: 2.5,
  /** What raising a fallen nest again costs, as a share of a breeding, and the seconds it takes to come up. */
  rebuild: 0.6,
  again: 45,
  /** Seconds a way out may stay blocked, and from one blow against what blocks it to the next. */
  patience: 20,
  batter: 3,
  blow: 900,
  push: 5,
  /**
   * Bred so far when the last wave comes, one of these difficulties drives it out all the same, on `share` of its life.
   */
  forced: [false, false, false, true, false],
  forcedAt: 0.5,
  /** Seconds before the hour at which everybody is told; from the first of them on the map shows the place. */
  told: [60, 30, 10],
  shown: 30,
} as const;
/** The father turns time back: seconds from his knees until the ground opens and until he is dust; then the breeding
 *  that follows, as in BREED. */
export const REWIND = { opens: 3, dust: 6, first: 90, each: 90, all: 360 } as const;
/** Everything about how hard they are, by difficulty. Nothing else of the difficulty touches them. */
export const HARD = {
  life: [0.7, 0.85, 1, 1.3, 1.6],
  might: [0.7, 0.85, 1, 1.15, 1.3],
  guards: [4, 6, 8, 11, 14],
  /** Metres a second a slowed calamity keeps at least, as a share of its walk. */
  slowed: 0.8,
  /** Share of its life one wound costs at most. */
  wound: 0.03,
  /** Share of its life one hero can take from it within so many seconds. */
  duel: { share: 0.045, within: 10 },
  /** Seconds out of the fight before it mends, and the share of its life a second mends. */
  calm: 15,
  mends: 0.005,
  /** Share of her life the widow drinks back within so many seconds at most. */
  drinks: { share: 0.04, within: 10 },
  /** Seconds between two flinches of one that stands. */
  flinch: 12,
} as const;
/** How each stands in a match before the difficulty: times the life it has in the lab, times the damage its blows do
 *  there to men, giants and buildings; and the share of his own life that a blow of WOUNDS.of costs a hero at least,
 *  whatever he wears, up to WOUNDS.most. */
export interface Weight {
  life: number;
  man: number;
  giant: number;
  house: number;
  hero: number;
}
export const WOUNDS = { of: 150, most: 0.45 } as const;
export const WEIGHT: Readonly<Record<CalamityKind, Weight>> = {
  K24: { life: 3.4, man: 0.28, giant: 1, house: 1, hero: 0.17 },
  N01: { life: 3.6, man: 0.32, giant: 1, house: 1, hero: 0.21 },
  V12: { life: 2.4, man: 0.155, giant: 1, house: 1, hero: 0.1 },
  M33: { life: 3.3, man: 0.42, giant: 1, house: 1, hero: 0.29 },
  R01: { life: 3.4, man: 0.3, giant: 1, house: 1, hero: 0.13 },
};
/** What the player's side is paid for one that falls, and for a nest torn down with something in it. */
export const SPOILS = { gold: 1200, xp: 900, rolls: 2, nest: 180 } as const;

/** Wave of hell from which the pictures of the five are fetched in the background. */
export const FETCH_AT = 11;
/** The more of them live, the stronger each is; whoever is left when one falls rages. */
export const BOND = { might: 0.08, hide: 0.06, wrath: 8, haste: 0.2 } as const;

/** What each goes for: worth of a victim of the kind, over that of a plain soldier. */
export interface Taste {
  /** Walls and gates, armed towers, works that earn, other buildings. */
  wall: number;
  gun: number;
  work: number;
  house: number;
  /** Shooters and casters, front rank, machines and giants, heroes. */
  shot: number;
  front: number;
  giant: number;
  hero: number;
}
export const TASTES: Readonly<Record<CalamityKind, Taste>> = {
  K24: { wall: 0.9, gun: 1.3, work: 0.5, house: 0.6, shot: 1, front: 1, giant: 1.1, hero: 1.4 },
  N01: { wall: 0.2, gun: 1.4, work: 0.4, house: 0.4, shot: 1.7, front: 0.8, giant: 1, hero: 1.4 },
  V12: { wall: 0.2, gun: 0.5, work: 0.4, house: 0.4, shot: 1.2, front: 1.3, giant: 0.9, hero: 1.4 },
  M33: { wall: 0.2, gun: 0.6, work: 1.8, house: 0.9, shot: 1.2, front: 0.9, giant: 0.8, hero: 1.2 },
  R01: { wall: 0.5, gun: 1, work: 0.4, house: 0.5, shot: 0.9, front: 1.4, giant: 1.8, hero: 1.4 },
};
/** How one picks and keeps its mark. */
export const HUNT = {
  /** Seconds between two looks round, and before it gives up a mark it cannot catch. */
  look: 0.5,
  gives: 12,
  /** Seconds it leaves such a mark alone. */
  spurns: 8,
  /** A healer, a weak hero and a gun nobody guards are worth so many times more, the command centre less. */
  healer: 1.6,
  weak: 1.6,
  weakAt: 0.4,
  bare: 1.4,
  bareR: 9,
  heart: 0.3,
  /** Worth falls by half every so many metres; a new mark must be so much better. */
  half: 14,
  better: 1.35,
} as const;
/** Walking on a map: seconds between two plans of a way, how near a waypoint counts, and how fast it hurries where
 *  nobody is about; seconds until it is set free where it does not get on: from ground that leads nowhere, from other
 *  ground, and where a leap has carried it into a pocket. */
export const WAY = { plan: 3, near: 1.4, far: 70, hurry: 1.9, out: 6, stuck: 14, lost: 40, shut: 0.8 } as const;

/** The slighter forms reach so many times further with all but their great moves; the pictures go with it. */
export const LONGER = { forms: new Set<CalamityId>(['N01', 'N02', 'V12', 'V13']), by: 1.5 } as const;
/** The move of each form that nothing breaks off. */
export const GREAT: ReadonlySet<string> = new Set(['Devour', 'Uproot', 'Sunder', 'Seven', 'Banquet', 'Beats']);
/** Great moves over one place follow each other: metres within which two share a place, seconds from one's last blow
 *  to the next one's warning at the least and the most, and how far off somebody who has the answer to a move waits
 *  for his turn. */
export const CHORUS = { place: 30, gap: [1, 2.5], reach: 34 } as const;
/** Who answers whose move with what, once it has landed. */
export const ANSWERS: Readonly<Record<string, { of: CalamityId; by: CalamityId; move: string }>> = {
  Siphon: { of: 'M33', by: 'R01', move: 'Beats' },
  Cage: { of: 'K24', by: 'N02', move: 'Blades' },
  Banquet: { of: 'V13', by: 'K24', move: 'Knell' },
};
/** Orders to all of them. */
export const WARHOST = {
  /** Living ones, or seconds since the first came out, after which they set out together. */
  enough: 3,
  waits: 150,
  /** Metres from the city where each gathers, how near counts as there, and the seconds nobody waits any longer. */
  stage: 44,
  near: 9,
  late: 45,
  /** Seconds one sets out after another at the most. */
  lead: 8,
  /** From this difficulty on, two at most come from one side, and one that is alone and this weak goes home once. */
  wits: 2,
  perSide: 2,
  weak: 0.25,
  alone: 40,
  /** Metres from a nest at which an enemy is a threat to it. */
  watch: 26,
  /** Metres before a nest its keeper stands. */
  post: 7,
} as const;
