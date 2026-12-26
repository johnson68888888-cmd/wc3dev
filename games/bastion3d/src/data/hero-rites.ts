// The rhythm and size of the heroes' great casts. Seconds count from the cast's first frame, metres from its centre;
// the areas themselves come from data/skills.ts.

import type { HeroKind } from './hero.ts';
import { SHIELD_RING } from './shield-ring.ts';

/**
 * Second of the blow, camera shake and picture hold (s) of each cast; the pose table (HERO_VIEW.cast) releases then.
 */
export const RITE_BLOW = {
  stomp: { at: 0.24, shake: 0.4, hold: 0.055 },
  pierce: { at: 0.02, shake: 0.14, hold: 0 },
  comet: { at: 0.34, shake: 0.32, hold: 0.04 },
  dawn: { at: 0.02, shake: 0.2, hold: 0 },
  wall: { at: 0.2, shake: 0.24, hold: 0.03 },
  bastion: { at: 0.2, shake: 0.42, hold: 0.06 },
  dash: { at: 0.02, shake: 0.2, hold: 0.045 },
  gale: { at: 0.02, shake: 0.06, hold: 0 },
  gust: { at: 0.02, shake: 0.22, hold: 0.05 },
  stormEnd: { at: 0.02, shake: 0.34, hold: 0.06 },
  frost: { at: 0.02, shake: 0.3, hold: 0.045 },
  breath: { at: 0.02, shake: 0.12, hold: 0 },
  grave: { at: 0.1, shake: 0.05, hold: 0 },
  // a weapon awakens (+10)
  awakenSun: { at: 0.8, shake: 0.42, hold: 0.06 },
  awakenForge: { at: 0.8, shake: 0.45, hold: 0.06 },
  awakenMoon: { at: 0.8, shake: 0.42, hold: 0.06 },
  awakenFrost: { at: 0.8, shake: 0.45, hold: 0.06 },
  // blows of an awakened weapon, one a second: no hold, and only a critical one shakes (fx/awakening-view.ts)
  rift: { at: 0, shake: 0, hold: 0 },
  abyss: { at: 0, shake: 0, hold: 0 },
  moonCut: { at: 0, shake: 0, hold: 0 },
  sunbolt: { at: 0, shake: 0, hold: 0 },
} as const;
export type RiteKind = keyof typeof RITE_BLOW;

/** Seconds a cast is drawn. */
const RITE_LIFE = 2.2;
/** The blows of a weapon end sooner, its awakening later. */
const OWN_LIFE: Partial<Record<RiteKind, number>> = {
  awakenSun: 2.9,
  awakenForge: 2.9,
  awakenMoon: 2.9,
  awakenFrost: 2.9,
  rift: 1.3,
  abyss: 0.9,
  moonCut: 1,
  sunbolt: 0.6,
};
export const riteLife = (k: RiteKind): number => OWN_LIFE[k] ?? RITE_LIFE;
/** A blow that gives way to the great casts when too many run. */
export const isBlow = (k: RiteKind): boolean => riteLife(k) < RITE_LIFE;
/** A weapon awakens: `r` the blow (m), `reach` where the light is drawn from, `dark` how far the day fades within
 *  `veil` m, `moon` the radius of the blood moon. */
export const AWAKEN_RITE = {
  of: { watcher: 'awakenSun', iron: 'awakenForge', blademaster: 'awakenMoon', lichking: 'awakenFrost' },
  r: 4.6,
  reach: 4.4,
  streams: 30,
  dark: 0.82,
  veil: 26,
  moon: 2.3,
} as const satisfies { of: Record<HeroKind, RiteKind> } & Record<string, unknown>;
/** 震地: slabs in rings (share of the radius, how many, metres long), `spread` s from the hammer to the rim. */
export const STOMP_RITE = {
  rings: [
    [0.32, 6, 1.2],
    [0.62, 10, 1.7],
    [0.92, 15, 2.2],
  ],
  deep: 0.45,
  spread: 0.16,
  sink: 1.05,
  fall: 0.6,
  cracks: 9,
} as const;
/** 熔炉断层: the same slabs, small, quick and gone before the next blow. */
export const RIFT_RITE = {
  rings: [
    [0.36, 5, 1.05],
    [0.8, 9, 1.45],
  ],
  deep: 0.2,
  spread: 0.2,
  sink: 0.4,
  fall: 0.32,
} as const;
/** 穿刺箭: the arrow crosses its line in `flight` s, `long` metres of it; `clods` thrown up along the furrow. */
export const PIERCE_RITE = { flight: 0.16, long: 2.6, clods: 26 } as const;
/** 盾墙 and 不屈: shields (metres tall, metres from the hero) that fall `drop` m one after another. */
export const WALL_RITE = {
  bulwark: { n: 5, tall: 2.05, out: SHIELD_RING.bulwark.out },
  unbowed: { n: 7, tall: 2.3, out: SHIELD_RING.unbowed.out },
  drop: 5,
  /** metres the shields hang off the ground while he walks, and fly outwards in their last `burst` s */
  lift: 0.4,
  fling: 1.5,
  burst: SHIELD_RING.burst,
  fall: 0.17,
  gap: 0.03,
} as const;
/** 霜冻新星: rings of spikes that run to the rim in `spread` s, stand, and shatter at `shatter` s. */
export const FROST_RITE = { rings: [1, 5, 8, 11, 14], spread: 0.2, shatter: 1.3 } as const;
/** 剑刃风暴: the ring of ground it sets alight (share of its radius), and the shake of each cut. */
export const STORM_RITE = { radiansPerSecond: 22, fire: [0.62, 0.92], shake: 0.05 } as const;
