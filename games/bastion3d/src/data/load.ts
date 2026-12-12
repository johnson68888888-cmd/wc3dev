// Loading numbers: when the launcher starts the engine early, and how long the full bar stays before the match shows.
export const LOAD = {
  /** ms after the launcher's first paint before the engine module is evaluated in idle time */
  preloadMs: 1200,
  /** ms the idle callback may wait before it runs anyway */
  preloadIdleMs: 3000,
  /** ms the loading screen holds at 100% (one paint and its fade; there is no minimum showing time) */
  doneHoldMs: 140,
} as const;
