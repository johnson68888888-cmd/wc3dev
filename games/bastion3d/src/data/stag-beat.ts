// The rhythm of the crowned stag's casts, in STAG_CASTS order and seconds of the cast: blood runs to his heart till it
// is full, the blow comes at once, and the thorns answer. Body, effects, camera and hits read the same beats.
import { FURNACE } from './caldera.ts';
import { type Beats, between, throbOf } from './cast-beat.ts';
import { HORN_RUSH, STAG_CASTS, THORN_BLOOM, THORN_TIDE } from './thornwood-skills.ts';

/** Seconds from the start of each cast to its strike, and to the end of his part in it. */
export const STAG_STRIKE = [1.5, 1.65, HORN_RUSH.warn] as const;
export const STAG_END = [2.4, 2.7, HORN_RUSH.warn + HORN_RUSH.dash + HORN_RUSH.toss] as const;

/** Cast second -> share of the Attack clip shown. Tide: he rears, hangs there, stamps. Bloom: he sinks lower round his
 *  heart, then leaps up and comes down on all of it. */
export const STAG_POSE: readonly [Beats, Beats] = [
  [
    [0, 0],
    [0.35, 0.12],
    [0.85, 0.29],
    [1.38, 0.41],
    [STAG_STRIKE[0], 0.56],
    [1.8, 0.62],
    [STAG_END[0], 1],
  ],
  [
    [0, 0],
    [0.45, 0.1],
    [1.3, 0.16],
    [1.5, 0.38],
    [STAG_STRIKE[1], 0.56],
    [2.05, 0.62],
    [STAG_END[1], 1],
  ],
];

/** The charge: how far he stands in the lowered blow, and in the toss that ends it. */
export const RUSH_LOW: Beats = [
  [0, 0],
  [0.3, 0.25],
  [0.85, 1],
  [HORN_RUSH.warn + HORN_RUSH.dash, 1],
  [HORN_RUSH.warn + HORN_RUSH.dash + 0.12, 0],
  [STAG_END[2], 0],
];
export const RUSH_TOSS: Beats = [
  [0, 0],
  [HORN_RUSH.warn + HORN_RUSH.dash, 0],
  [HORN_RUSH.warn + HORN_RUSH.dash + 0.12, 1],
  [HORN_RUSH.warn + HORN_RUSH.dash + 0.3, 0.9],
  [STAG_END[2], 0],
];

/** Phase of a blow as the effects read it: the strike stands where the plain blow has it. */
export function castPhase(k: number, age: number): number {
  const strike = STAG_STRIKE[k];
  return age < strike ? (FURNACE.contact * age) / strike : FURNACE.contact + (age - strike) / STAG_END[k];
}

/** 0..1: how full cast `k` is, `since` seconds after its strike (below 0 before it); it is spent at once. */
export function bloodCharge(k: number, since: number): number {
  return between(-STAG_CASTS[k].warn, 0, since) * (1 - between(0, 0.06, since));
}
export const bloodThrob = (k: number, since: number): number => throbOf(bloodCharge(k, since));

const { wave, bite } = THORN_TIDE;
/** Blows the camera feels: second of the cast, strength. */
export const STAG_BLOWS: readonly Beats[] = [
  [
    [STAG_STRIKE[0], 0.45],
    [STAG_STRIKE[0] + wave + bite.snap, 0.6],
  ],
  [
    [STAG_STRIKE[1], 0.85],
    [STAG_STRIKE[1] + THORN_BLOOM.wave, 0.4],
  ],
  [
    [STAG_STRIKE[2], 0.35],
    [STAG_STRIKE[2] + HORN_RUSH.dash + 0.06, 0.65],
  ],
];
