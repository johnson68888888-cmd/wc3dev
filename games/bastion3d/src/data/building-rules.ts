// Building rules: construction sites, fire, sawmills, training, demolition, repair, fallen houses.
/** Building rules: sites, sawmills, training, demolition, repair, fallen houses. */
export const BLD_RULES = {
  /** a construction site starts at this fraction of full hp */
  siteHp: 0.1,
  /** a finished building below this hp fraction burns: lit like a brazier (detect.ts `bLit`), set on fire in view */
  ignite: 0.3,
  /** fire (building-fire.ts): heat per burning cell per s × flammable, ignition heat, cooling per s, burn hp per s */
  heatRate: 0.1,
  igniteHeat: 1,
  cool: 0.2,
  burnDps: 12,
  /** a sawmill claims up to sawTrees unclaimed trees within sawReach cells; wood per tick: trees / treesPerWood,
   * at most sawWood */
  sawReach: 9,
  sawTrees: 32,
  treesPerWood: 4,
  /** wood a claimed tree holds: the sawmill's output is taken from its trees, an empty one is felled */
  woodPerTree: 60,
  sawWood: 8,
  /** training queue length */
  queue: 6,
  /** demolishing refunds this fraction of the invested cost */
  refund: 0.5,
  /** demolishing a site still under construction (cancel) refunds this fraction */
  cancelRefund: 1,
  /** a full repair costs this fraction of the invested cost and takes max(repairMinT, build time) s; slower for
   * repairHitT s after each hit (speed × repairHitSpeed) */
  repairCost: 0.5,
  /** a building missing less than this fraction of its hp needs no repair */
  repairMin: 0.01,
  repairMinT: 5,
  repairHitT: 1.5,
  repairHitSpeed: 0.5,
  /** no building goes where a living zombie stands within zombieClear m of its footprint */
  zombieClear: 0.3,
  /** a destroyed house releases this many walkers, scattered over a houseSpread m square */
  houseZombies: 4,
  manorZombies: 2,
  houseSpread: 2.4,
  /** a trained soldier steps out doorOut m in front of the barracks and, without a rally point, walks to a spot
   * rallyAhead..rallyAhead + rallyDepth m in front, within ± rallySpread / 2 m sideways */
  doorOut: 0.8,
  rallyAhead: 2.5,
  rallyDepth: 1.5,
  rallySpread: 3,
} as const satisfies Record<string, number>;
