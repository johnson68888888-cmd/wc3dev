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
  shoreArc: 1.65,
  stoneY: 2.8,
  idleScan: 0.15,
} as const;

// Mount offsets from the centre of the footprint, in metres. Draw time is part of the attack interval.
// One waterfront for every tier. Leave the rear starboard corner clear for the battery, including recoil.
export const PORT = { scale: 0.74, x: -0.37, z: 0.41, quay: 0.8, lift: 0.28, mast: 0.65 } as const;
const gunScale = 0.54;
export const COAST_GUN = {
  x: 0.86,
  z: -0.86,
  deck: 1.435 + PORT.lift,
  scale: gunScale,
  out: 0.98 * gunScale,
  bore: 1.16 * gunScale,
  draw: 0.32,
  kick: 0.047,
};
export const TOWER_COURSE = 0.65;
export const towerLift = (level: number): number => Math.min(2, Math.max(0, level - 1)) * TOWER_COURSE;
export const BOLT_LIFT = 0.48;
export const FIRE_SCALE = 1.21;
export const CATAPULT_DRAW = 0.64;
export const catapultMount = (burning: boolean): { y: number; z: number; angle: number; length: number } =>
  burning ? burningMount : timberMount;
const burningMount = { y: 1.12 * FIRE_SCALE, z: -0.27 * FIRE_SCALE, angle: 0.83, length: 1.41 * FIRE_SCALE };
const timberMount = { y: 2.47, z: 0.4, angle: 1.36, length: 1.52 };
