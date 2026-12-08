// Wind drift of shots (projectiles.ts): a shot lands `k` × wind strength × flight distance m downwind. Stones (high
// lobs) drift more than arrows; an arrow drifts only once its target is gone (while it lives the arrow homes).

export const WIND_PROJ = {
  stone: { k: 0.12 },
  arrow: { k: 0.03 },
} as const;
