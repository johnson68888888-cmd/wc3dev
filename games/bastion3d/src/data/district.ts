// Civilian growth by public wave, the maximum is a goal rather than a construction restriction.
export const DISTRICT = {
  districts: [
    [0, 6, 8],
    [1, 10, 14],
    [3, 16, 24],
    [7, 24, 36],
  ],
  estateStep: 4,
  estateLimit: 48,
  housingPulse: 3,
  builders: 3,
  /** homes lost within `raidMemory` s that make a razed quarter: rebuilt faster, a crew for each */
  razed: 4,
  raidMemory: 120,
  danger: 7,
  rebuildBuffer: 35,
  safeMargin: 2,
  millLimit: 6,
  cool: 45,
  depth: [5, 8, 13, 9, 14, 4, 18, 7, 19, 6, 20],
  stride: 5,
  /** the halls the city lives by, and the corner of the inner keep each looks for first (m from the command centre
   *  both ways): clear of the gate batteries, with a lane left along the curtain */
  halls: ['barracks', 'altar', 'warehouse', 'shop'],
  keep: 7.5,
} as const;
