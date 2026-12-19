// Loading numbers: when and how gently the launcher readies the world, and how long the full bar stays.
export const LOAD = {
  /** ms after the launcher's first paint before the world is readied in the background */
  prepareMs: 100,
  /** ms the idle callback may wait before it runs anyway */
  prepareIdleMs: 500,
  /** ms of shader work per frame behind the launcher */
  sliceMs: 10,
  /** the same at the loading screen, whose bar keeps moving */
  rushMs: 150,
  /** ms the loading screen holds at 100% (one paint and its fade; there is no minimum showing time) */
  doneHoldMs: 140,
} as const;
