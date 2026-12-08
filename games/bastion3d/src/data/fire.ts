// Fire spread rules (fire-spread.ts): burning ground lights the trees around it; weather factors are in weather-sim.ts.

/** The fire advances every `tick` s. Each burning cell lights each standing tree among its 8 neighbours with odds
 *  `spread` per s (× weather); a lit tree burns `burn` s (× weather), then is felled; ground under a flare patch keeps
 *  burning `ground` s after the patch last covered it. */
export const FIRE = {
  tick: 0.25,
  spread: 0.05,
  burn: 6,
  ground: 1,
} as const satisfies Record<string, number>;

/** Flames on burning trees (tree-fire-view.ts): `size` flame scale, `y` m above the ground. */
export const FIRE_VIEW = { size: 1.4, y: 0.6 } as const satisfies Record<string, number>;
