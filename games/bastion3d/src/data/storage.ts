// Base capacity, additional capacity per completed warehouse, and planning thresholds.
export const STORAGE = {
  gold: [3000, 1500],
  wood: [1500, 750],
  crisis: 0.2,
  low: 0.4,
  invest: 0.7,
  expand: 0.85,
  full: 0.95,
  stores: 3,
  annexes: 2,
  towers: 4,
  fighters: 8,
  pulse: 5,
  posts: [18, 21, 24, 27, 30],
  offsets: [5, 9, 13, 7, 11, 15],
  hordeFighters: [1, 2, 3, 4, 5],
  hordeGuns: 3,
} as const;
