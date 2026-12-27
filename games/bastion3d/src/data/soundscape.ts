// The listener follows the camera. Distances are in metres, times in simulation seconds.
export const SOUNDSCAPE = {
  day: 0.28,
  night: 0.32,
  fog: 0.35,
  rain: 0.46,
  snow: 0.44,
  blizzard: 0.52,
  wind: 0.2,
  breeze: 0.34,
  forest: 0.33,
  trees: 18,
  town: 0.26,
  watch: 0.19,
  nearChime: 0.24,
  siege: 0.23,
  stormTown: 0.35,
  pool: 0.35,
  water: 0.26,
  fire: 0.46,
  fireHush: 0.48,
  horde: 0.32,
  hordeReach: 52,
  swarm: 14,
  alarm: 3,
  clash: 4,
  fights: 8,
  cluster: 6,
  snowDepth: 0.18,
  dry: 0.18,
  townReach: 36,
  shore: 16,
  townSize: 3,
  resolution: 64,
  pausedRefresh: 250,
} as const;

/** Milliseconds from contact to the first word and the latest useful warning. */
export const REPORT = { attack: 365, breach: 505, expire: 3100, settle: 3500 } as const;

export const REPLY = {
  woods: 10,
  windSeconds: 22,
  turn: 0.52,
  shot: 1.25,
  east: 2,
  quiet: 5,
  still: 0.58,
} as const;
