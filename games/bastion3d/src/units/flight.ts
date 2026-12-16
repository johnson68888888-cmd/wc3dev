// Shared projectile clock, vertical path and tangent used by flight, tips and trails.
export function flightHeight(t: number, rise: number, dy: number, direct: boolean): number {
  if (!rise) return dy * t;
  return direct ? t * (rise + (dy - rise) * t) : dy * t + rise * Math.sin(t * Math.PI);
}
export function flightSlope(t: number, rise: number, dy: number, direct: boolean): number {
  if (!rise) return dy;
  return direct ? rise + 2 * t * (dy - rise) : dy + Math.PI * rise * Math.cos(t * Math.PI);
}

/** The firing tick already moved a full step. Map its start back to the socket and retain the impact tick. */
export function shownProgress(t: number, step: number, alpha: number): number {
  const next = Math.min(1, t + step);
  const advanced = t + alpha * (next - t);
  if (step >= 1) return advanced;
  return Math.min(1, Math.max(0, (advanced - step) / (1 - step)));
}
// Normalized progress from launch to impact. The view can look one partial step ahead, stopping at the target.
export function flightProgress(t: number, speed: number, distance: number, dt: number): number {
  return Math.min(1, t + (dt * speed) / Math.max(distance + 0.01, 1));
}
