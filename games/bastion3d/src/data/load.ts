// Loading numbers: when and how gently the launcher readies the world, and the loading screen's shortest showing.
export const LOAD = {
  /** ms after the launcher's first paint before the world is readied in the background */
  prepareMs: 100,
  /** ms the idle callback may wait before it runs anyway */
  prepareIdleMs: 500,
  /** ms of shader work per frame behind the launcher */
  sliceMs: 10,
  /** objects drawn for the first time per frame there: each sends its vertices, about 1 ms */
  drawn: 24,
  /** the same at the loading screen, whose bar keeps moving */
  rushMs: 150,
  /** MB of model textures per frame that follow once the match runs; what comes into view goes at once */
  frameMB: 6,
  /** frames a match runs before they start: its first pictures have the GPU to themselves */
  settleFrames: 30,
  /** ms the loading screen stays at least: a world readied behind the launcher would only make it flicker */
  showMs: 150,
} as const;
