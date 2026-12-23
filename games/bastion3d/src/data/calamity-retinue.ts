// Those who serve the pale widow: each with a plain blow and one great skill of his own. As in calamity-widow.ts.
import type { ServantId } from './calamity.ts';

/** `skill`: seconds between two of them; `from`: how close he must be for it. */
interface Servitor {
  hp: number;
  speed: number;
  reach: number;
  share: number;
  wait: number;
  skill: number;
  from: number;
}
export const SERVITORS: Readonly<Record<ServantId, Servitor>> = {
  R21: { hp: 2200, speed: 5, reach: 6.2, share: 0.45, wait: 1.5, skill: 5, from: 13 },
  R22: { hp: 1400, speed: 3.6, reach: 19, share: 0.4, wait: 1.8, skill: 5.5, from: 21 },
  R25: { hp: 3200, speed: 4, reach: 6.8, share: 0.65, wait: 1.9, skill: 6, from: 17 },
};
/** How wide a guard stabs and an executioner mows. */
export const STAB = 1.1;
export const MOWS = 1.35;
/** Three rushes of the guard; each throws a crescent of blood `runs` metres on. */
export const MOONS = { rush: 3.6, runs: 13, half: 3.1, over: 0.3, share: 0.5 } as const;
/** The warlock's star of blood goes to pieces over the crowd: spears for `lasts` seconds, then they burst. */
export const BLOOD_STAR = { r: 6.4, falls: 0.3, lasts: 0.45, share: 0.85, bursts: 1.15, burst: 0.5 } as const;
/**
 * The executioner leaps on the thick of them from second `up` of the clip; what he hooks he draws in, and it bursts.
 */
export const HARVEST = { up: 0.3, high: 9, r: 7, share: 1.1, draws: 0.32, bursts: 0.42, burst: 0.8 } as const;
