// Fixed-step simulation clock: real time in, whole steps out; alpha for render interpolation.

export interface StepLoop {
  /** Steps run since reset; simulation time is `step * dt`. */
  readonly step: number;
  readonly dt: number;
  /** Fraction of the next step already elapsed, in [0, 1): render blends previous -> current state by it. */
  readonly alpha: number;
  /** Adds real seconds (already scaled by game speed) and runs the due steps. Returns how many ran. */
  advance(seconds: number, run: (dt: number, step: number) => void): number;
  /** Back to `step` with nothing accumulated: 0 for a new game, the saved step when loading. */
  reset(step?: number): void;
}

/** `maxSteps` caps catch-up after a stall so a slow frame can't snowball into a slower one. */
export function createStepLoop(hz = 20, maxSteps = 8): StepLoop {
  const dt = 1 / hz;
  let step = 0;
  let acc = 0;
  return {
    get step() {
      return step;
    },
    dt,
    get alpha() {
      return Math.max(0, acc / dt);
    },
    advance(seconds, run) {
      acc += seconds;
      let n = 0;
      // epsilon: 0.12 + 0.03 must give 3 steps of 0.05 despite float rounding
      while (acc >= dt - 1e-9 && n < maxSteps) {
        acc -= dt;
        run(dt, step);
        step++;
        n++;
      }
      if (n === maxSteps) acc = Math.min(acc, dt * 0.999);
      return n;
    },
    reset(to = 0) {
      step = to;
      acc = 0;
    },
  };
}
