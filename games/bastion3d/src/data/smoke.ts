// Smoke cloud rules (smoke.ts): fire cells and burning buildings emit clouds that drift, grow, fade and block sight.

/** Every `tick` s each burning cell (tree or ground) emits with odds `cell`, each burning building with odds `bld`: a
 *  source within `merge` m of a cloud renews its `ttl` s, else a cloud of radius `r0` starts (at most `cap` clouds).
 *  Clouds drift downwind at `drift` m/s × wind strength, grow `grow` m/s up to `rMax` m. */
export const SMOKE_SIM = {
  tick: 0.5,
  cap: 40,
  ttl: 12,
  r0: 1.5,
  rMax: 3.5,
  grow: 0.25,
  merge: 2,
  cell: 0.08,
  bld: 0.6,
  drift: 0.4,
} as const satisfies Record<string, number>;

/** Smoke view (smoke-view.ts): puffs per second per cloud (× its area share), puffs spread over the cloud's width. */
export const SMOKE_VIEW = { rate: 3, y: 1.5 } as const satisfies Record<string, number>;
