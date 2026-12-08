// Night aim: a soldier shooting at night from outside every light source aims worse.
export const NIGHT_AIM = {
  /** shot damage multiplier at night when no lit building or fire is within COLD.warmR (the hero carries a torch) */
  dark: 0.8,
} as const;
