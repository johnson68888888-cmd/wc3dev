// Lightning rules (lightning-strike.ts): in rain, every `period` s a strike happens with chance `odds`. With chance
// `rodOdds` (when a finished rod stands) it hits the highest finished rod building (tower / ballista): `rodDmg` hp
// (never below the ignite floor) and its adjacent standing trees light. Otherwise it samples up to `tries` random
// cells and lights the standing tree on the highest ground. Every bolt is thunder: noiseAt(landing, `loud`) wakes
// dormant zombies within noiseR × loud × weather / night carry.
export const LIGHTNING = {
  period: 10,
  odds: 0.5,
  tries: 24,
  rodOdds: 0.3,
  rodDmg: 60,
  loud: 3,
} as const satisfies Record<string, number>;

/** Building keys that draw bolts away from trees. */
export const LIGHTNING_RODS = ['tower', 'ballista'] as const;
