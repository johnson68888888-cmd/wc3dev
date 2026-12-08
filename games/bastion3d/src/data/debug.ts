// Dev overlay tuning (#debug=… views); never read by the sim or production gameplay.

/** Pathing overlay (debug-path-view.ts): cells within `radius` cells of the camera target, drawn `y` m above the
 *  ground; tile size `tile` (share of a cell) at `alpha`; flow arrows `arrow` cells long with heads `head` long at
 *  ±`headAngle` rad; up to `pathPoints` soldier path points. Colours per cell kind (see `PATH_KIND`) as RGB 0..1. */
export const PATH_DEBUG = {
  radius: 40,
  y: 0.06,
  tile: 0.9,
  alpha: 0.35,
  arrow: 0.7,
  head: 0.25,
  headAngle: 0.5,
  pathPoints: 4096,
  colors: {
    walk: [0.2, 0.8, 0.3],
    narrow: [0.75, 0.8, 0.2],
    wall: [0.95, 0.5, 0.1],
    source: [0.3, 0.5, 1],
    unreached: [0.6, 0.3, 0.8],
    blocked: [0.9, 0.15, 0.15],
  },
  arrowColor: [1, 1, 1],
  pathColor: [0.2, 0.9, 1],
} as const satisfies {
  colors: Record<string, readonly [number, number, number]>;
  arrowColor: readonly [number, number, number];
  pathColor: readonly [number, number, number];
  [k: string]: unknown;
};
