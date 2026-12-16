// Presentation-only hitstop slow-motion pulse for climactic impacts (boss death, phases, ultimates). Never touches sim.
let left = 0;
let held = 0;

/** A still frame has priority over ordinary slow motion. Concurrent pulses expire together. */
export function freezeFrame(seconds: number): void {
  held = Math.max(held, seconds);
}

/** Triggers a brief slow-motion impact pulse lasting `sec` real seconds (non-stacking max). */
export function hitstopTrigger(sec: number): void {
  if (sec > left) left = sec;
}

/** Resets hitstop on new game. */
export function hitstopReset(): void {
  left = 0;
  held = 0;
}

/** Real-time scale factor for advancing the live game loop (0.18 while active, else 1). */
export function hitstopScale(rdt: number): number {
  if (rdt <= 0 || (left <= 0 && held <= 0)) return 1;
  const still = Math.min(held, rdt);
  const slow = Math.max(0, Math.min(left, rdt) - still);
  held -= still;
  left = Math.max(0, left - rdt);
  return Math.max(0, 1 - (still + slow * 0.82) / rdt);
}
