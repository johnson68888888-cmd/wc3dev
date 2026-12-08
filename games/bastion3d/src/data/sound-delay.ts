// Sound travel delay: how late a world sound arrives by its distance from the camera look-at point.
export const SOUND_DELAY = {
  /** metres per second (speed of sound) */
  speed: 343,
  /** nearer sounds stay instant, m */
  minDist: 20,
  /** longest wait, s */
  maxDelay: 1.5,
} as const;

/** Seconds until a sound `dist` metres away is heard; 0 under `minDist`. */
export function delayFor(dist: number): number {
  if (dist < SOUND_DELAY.minDist) return 0;
  return Math.min(SOUND_DELAY.maxDelay, dist / SOUND_DELAY.speed);
}
