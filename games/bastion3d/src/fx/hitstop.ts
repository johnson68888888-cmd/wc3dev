// Presentation-only hitstop slow-motion pulse for climactic impacts (boss death, phases, ultimates). Never touches sim.
let left = 0;

/** Triggers a brief slow-motion impact pulse lasting `sec` real seconds (non-stacking max). */
export function hitstopTrigger(sec: number): void {
  if (sec > left) left = sec;
}

/** Resets hitstop on new game. */
export function hitstopReset(): void {
  left = 0;
}

/** Real-time scale factor for advancing the live game loop (0.18 while active, else 1). */
export function hitstopScale(rdt: number): number {
  if (rdt <= 0 || left <= 0) return 1;
  const slow = Math.min(left, rdt);
  left -= slow;
  return 1 - (slow * 0.82) / rdt;
}
