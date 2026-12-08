// Minimap fire layer numbers: burning cells as dots, burning buildings as rings (px); risk = flammable cells downwind
// of a burning cell (minimap-risk.ts): `min`..FIRE_EMBER.reach cells away within FIRE_EMBER.cone (+ half a wind bucket)
// of the wind direction, quantised to `buckets`; nothing marked while wind strength < `minAmp`.
export const MINIMAP_FIRE = {
  colour: '#ff6a1f',
  cellSize: 1.8,
  ringPad: 2,
  ringWidth: 1.5,
  risk: { colour: 'rgba(255, 190, 40, 0.4)', cellSize: 2.4, min: 1, buckets: 16, minAmp: 0.05 },
} as const;
