// Game numbers: tune balance here, one value per line.
export const GAME = {
  /** sim steps per second */
  hz: 20,
  /** half size of the square arena, metres */
  arena: 12,
  /** player speed, m/s */
  speed: 6,
  /** pickup distance, metres */
  reach: 0.9,
  /** coins on the field at the start */
  coinsStart: 6,
  /** most coins on the field at once */
  coinsMax: 24,
  /** seconds between new coins */
  spawnEvery: 1.2,
  /** points per coin */
  coinScore: 10,
  /** round length, seconds */
  duration: 45,
} as const satisfies Record<string, number>;
