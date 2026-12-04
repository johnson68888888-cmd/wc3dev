// Event kinds the sim emits; the view and HUD turn them into effects and messages.
export const EV = {
  /** x, z = where; v = new score; id = coin slot */
  pickup: 1,
  /** x, z = where; id = coin slot */
  spawn: 2,
  /** v = final score */
  over: 3,
} as const;
