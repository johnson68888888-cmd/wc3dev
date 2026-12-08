// Horde dust numbers (view only).

/** Dust under running zombies (horde-dust.ts): per display frame at most `cap` awake moving zombies within `range` m
 *  of the camera's look-at point get a turn; above `minSpd` m/s a visit puffs with chance `chance` per extra m/s at
 *  body radius `radRef` (scaled by rad / radRef, at most 1) per `refDt` s of frame time (longer or shorter frames
 *  compound it); puff size `size` at `radRef`, × sqrt(rad / radRef). */
export const HORDE_DUST = {
  cap: 12,
  range: 60,
  minSpd: 2.5,
  chance: 0.1,
  size: 0.5,
  radRef: 0.32,
  refDt: 1 / 60,
} as const;
