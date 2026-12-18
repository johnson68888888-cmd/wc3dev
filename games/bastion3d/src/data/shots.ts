// Tower arrows, ballista bolts and catapult stones (building-step.ts, garrison.ts). Balance changes go here.

/** Tower arrows, ballista bolts and catapult stones (a high lob from the deck centre): projectile, muzzle
 *  height / offset m, re-scan delay s while nothing is in range.
 *  A tower's second arrow (level 3) leaves `arrow2` m off the first along x and -z. */
export const SHOTS = {
  frost: { spd: 31, arc: 1.2, noise: 1 },
  frostTime: 2,
  frostSpeed: 0.7,
  winterSpeed: 0.6,
  arrow: { spd: 40, noise: 1 },
  arrowY: 3.66,
  arrow2: 0.3,
  bolt: { spd: 30, scale: 2.4, arc: 1.2, noise: 1.25 },
  boltY: 2.1,
  boltOut: 1.3,
  stone: { spd: 20, scale: 3.2, arc: 7, noise: 1.5, rock: true },
  stoneY: 2.8,
  idleScan: 0.15,
} as const;

// Seconds from acquiring the bearing until the throwing cup releases its load.
export const CATAPULT_DRAW = 0.64;
export const catapultMount = (burning: boolean): { y: number; z: number; angle: number; length: number } =>
  burning ? burningMount : timberMount;
const burningMount = { y: 1.12, z: -0.27, angle: 0.83, length: 1.41 };
const timberMount = { y: 2.47, z: 0.4, angle: 1.36, length: 1.52 };
