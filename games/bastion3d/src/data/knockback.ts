// Splash knockback numbers: how far a blast shoves zombies and which bodies are too big to move.
export const KNOCK = {
  /** shove at the blast centre for a zero-radius body, m (falls off linearly to 0 at the splash edge) */
  dist: 1.6,
  /** bodies with rad at or above this (fat, boss) are not moved; below it the shove shrinks linearly with rad */
  heavyRad: 0.7,
} as const;
