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
  /** guns beside each depot, and `zone` more once the treasury overflows */
  annexes: 2,
  zone: 3,
  towers: 4,
  /** a full treasury fields this many more, `mortars` of them siege crews */
  fighters: 24,
  mortars: 6,
  pulse: 5,
  posts: [18, 21, 24, 27, 30],
  offsets: [5, 9, 13, 7, 11, 15],
  hordeFighters: [1, 2, 3, 4, 5],
  hordeGuns: 3,
} as const;

/** Trade between a faction's own goods: `rate` of one good for one of another, a lot of `lot` × the store's room for
 *  it at a time. */
export const BARTER = { rate: 3, lot: 0.1 } as const;
