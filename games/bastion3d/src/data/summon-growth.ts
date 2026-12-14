// Frost knight summon growth: what Ghouls and the Frost Wyrm take from the knight (统御), from its intelligence, and
// from 魂火 soul stacks earned by their kills; how the stacks show. Balance changes go here.

export const SUMMON_GROWTH = {
  /** share of the knight's gains over its bare level-1 numbers (levels, gear, talents, sockets, tree) a Ghoul adds:
   *  hp, damage, armor; crit: share of the knight's crit odds (its crit multiplier is taken whole); rate: the
   *  knight's attack-speed gain is taken whole */
  inherit: { hp: 0.25, dmg: 0.3, armor: 0.5, crit: 0.5 },
  /** Ghoul hp / damage and Wyrm breath + perInt per intelligence point the knight gained past level 1 */
  perInt: 0.01,
  /** each Wyrm breath adds the knight's attack × heroDmg, and crits with the knight's odds and multiplier */
  wyrmHeroDmg: 0.6,
  /** a kill by a Ghoul (blow or burst) or the Wyrm is one soul; every `per` souls is one stack (at most `max`), each
   *  stack + `step` to Ghoul hp / damage and Wyrm breath damage */
  souls: { per: 40, step: 0.03, max: 15 },
} as const;

/** How the stacks show (view): a Ghoul or the Wyrm glows `glow` × brighter per stack and is drawn `size` × bigger per
 *  stack; Ghouls shed `motes` cold motes a second per stack; claw and burst effects grow `fx` × per stack. */
export const SOUL_LOOK = { glow: 0.12, size: 0.012, motes: 0.8, fx: 0.04 } as const;
