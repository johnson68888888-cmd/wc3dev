// View-only tuning: forest cell size and LOD distances.
export const FOREST = {
  /** Cell edge, m: each cell is culled on its own in the main and shadow passes. */
  cell: 32,
  /** Cell edge for the coarse shadow-only casters (the shadow box is up to 160 m wide), m. */
  shadowCell: 64,
  /** Cell edge for the distant ring outside the map (always coarse and unshadowed), m. */
  ringCell: 60,
  /** Eye distance (to the cell's bounds), m, beyond which trees use the coarse LOD. */
  farAt: 45,
  /** Distant ring outside the map: tree count and radius band, m. */
  ringTries: 2600,
  ringMin: 100,
  ringSpan: 70,
} as const satisfies Record<string, number>;

/** Adaptive detail levels (packages/render autoQuality), full detail first: shadow map edge, px; forest LOD
 *  distance factor. The governor interleaves them with render-scale steps. */
export const DETAIL = [
  { shadowMap: 4096, lod: 1 },
  { shadowMap: 2048, lod: 0.75 },
  { shadowMap: 1024, lod: 0.5 },
] as const satisfies readonly { shadowMap: number; lod: number }[];
