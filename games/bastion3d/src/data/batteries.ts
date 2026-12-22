// Target numbers include construction orders. Every shot and construction still uses the regular economy.
export const BATTERY = {
  human: [10, 12, 14, 17, 21],
  chill: [2, 3, 4, 5, 6],
  horde: [3, 4, 6, 8, 10],
  first: 3,
  siege: 3,
  mobilize: [5, 5, 4, 3, 2],
  fallback: 2,

  coldCost: 2,
  interval: 4,
  fireLanes: [4, 7, 5, 8, 6],
  ranks: [8, 13, 7, 14, 6, 9],
  searches: 10,
  weights: { priority: 3, pressure: 6, chill: 5, door: 2 },
  shield: 4,
  offset: 4,
  spread: 3,
  flanks: [0, 2, -2, 4, -4],
  stock: [160, 155, 145, 130, 115],
  clearance: 3,
  remote: 18,
} as const;
