// Morale: a soldier swamped by zombies shoots weaker (derived each shot, not saved).
export const MORALE = {
  /** radius around the shooter in which zombies and allies are counted, m */
  r: 8,
  /** fewer awake zombies in range than this never shake anyone */
  minZombies: 6,
  /** shaken when awake zombies > ratio × living allies in range (the shooter not counted) */
  ratio: 3,
  /** shot damage multiplier while shaken */
  dmg: 0.75,
} as const;
