// Legacy across games: shards a game earns and the vault of kept gear (legacy.ts, legacy-gear.ts). Balance changes go
// here.

export const LEGACY = {
  /** shards a game earns: per night survived, `perKills` shards per `kills` kills, for the boss, for a win */
  perNight: 10,
  kills: 100,
  perKills: 2,
  boss: 25,
  win: 50,
  /** vault slots; one item may be stored per game */
  vaultSlots: 3,
  /** a stored item drops to this item level and grows one level per night in play, back up to its own */
  vaultLv: 3,
} as const;
