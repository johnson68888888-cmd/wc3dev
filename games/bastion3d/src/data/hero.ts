// Hero rules: one at a time, levels from kills nearby, the inventory, shopping at the altar. Balance changes go here.

export const HERO = {
  maxLevel: 10,
  /** total xp needed for level n + 2 (index n): level 2 at xpTo[0] */
  xpTo: [80, 200, 360, 560, 800, 1080, 1400, 1760, 2160],
  /** each level past the first adds these to the hero's base stats */
  perLevel: { hp: 45, dmg: 3 },
  /** a zombie killed within xpRange m of the hero (by anyone) gives xpPerHp × its full hp */
  xpRange: 18,
  xpPerHp: 0.2,
  /** reviving a fallen hero costs this fraction of the summon cost (level and items are kept) */
  revive: 0.6,
  /** inventory slots */
  slots: 6,
  /** the hero buys and sells within shopR m of an altar's edge; selling refunds `sell` of the price */
  shopR: 6,
  sell: 0.5,
  /** the fallen hero's body lies this many s, then vanishes (it does not rise) */
  bodyT: 3,
} as const;
