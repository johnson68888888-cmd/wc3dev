// The buildings' working hours: when each of the hive's bays is open, and when the station's arms are on the metal.

/** Seconds of the station's round over its three spots. */
export const REPAIR = 7.5;
/** Whether the station's arms are on the metal. */
export const repairing = (w: { readonly t: number; readonly power: number }): boolean =>
  w.power > 0.3 && (((w.t % REPAIR) / REPAIR) * 3) % 1 < 0.72;
/** Seconds between the bays' doors, and how long one stays up. */
export const BAYS = { every: 3.4, open: 0.9, stay: 2.7 } as const;
/** 0..1 how far bay `k` (0 middle, 1 right, 2 left) is open at second `t` of the loop. */
export function bayOpen(t: number, k: number): number {
  const u = (t % (BAYS.every * 3)) - k * BAYS.every;
  if (u < 0) return 0;
  return ease(u / BAYS.open) * (1 - ease((u - BAYS.stay) / 0.6));
}

function ease(k: number): number {
  const u = Math.max(0, Math.min(1, k));
  return u * u * (3 - 2 * u);
}
