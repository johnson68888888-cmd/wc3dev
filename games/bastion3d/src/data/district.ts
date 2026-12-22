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
  danger: 7,
  rebuildBuffer: 35,
  safeMargin: 2,
  millLimit: 6,
  cool: 45,
  depth: [5, 8, 13, 9, 14, 4, 18, 7, 19, 6, 20],
  stride: 5,
} as const;
