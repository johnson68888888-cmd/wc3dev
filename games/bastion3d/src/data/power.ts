// 战力 (power): one number for how strong a soldier, the hero or a piece of gear is (units/power.ts). Weights here.

export const POWER = {
  /** per point of sustained damage a second (crit odds averaged in), × (1 + range × rangeAmp) */
  dps: 8,
  /** Expected collateral targets and successful hits while hurt. */
  splashTargets: 1.5,
  recoveryHits: 12,
  rangeAmp: 0.02,
  /** per point of effective health: health through armour and evasion */
  ehp: 0.5,
  /** per m/s of move speed */
  spd: 20,
  /** the hero: per learnt skill level */
  skill: 40,
  /** gear: beside its stats, a legend or artifact effect, and a set piece's or shop item's effect */
  legend: 120,
  effect: 60,
} as const;
