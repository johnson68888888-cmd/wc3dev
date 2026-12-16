// Normalized progress from launch to impact. The view can look one partial step ahead, stopping at the target.
export function flightProgress(t: number, speed: number, distance: number, dt: number): number {
  return Math.min(1, t + (dt * speed) / Math.max(distance + 0.01, 1));
}
