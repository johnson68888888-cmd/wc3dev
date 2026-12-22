// The arithmetic of a great cast's rhythm, shared by the field bosses: where a clip stands at a second of the cast, how
// a charge throbs as it fills, and which blows the camera owes between two frames.

/** 0..1 of the way from `a` to `b`. */
export const between = (a: number, b: number, t: number): number => Math.min(1, Math.max(0, (t - a) / (b - a)));

export type Beats = readonly (readonly [at: number, value: number])[];

/** The value at `t` on the straight lines through `beats`; `t` itself past the last one. */
export function followBeats(beats: Beats, t: number): number {
  for (let i = 1; i < beats.length; i++) {
    const [t1, v1] = beats[i];
    if (t > t1) continue;
    const [t0, v0] = beats[i - 1];
    return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  return t;
}

/** 0..1: the throb of a charge `c` full, each beat sooner and stronger than the last; it peaks as the charge fills. */
export const throbOf = (c: number): number => Math.sin(Math.PI * (1.5 * c + 2 * c * c)) ** 2 * (0.35 + 0.65 * c);

/** The shake owed for the `blows` (second, strength) after `from`, up to `to`. */
export function blowsBetween(blows: Beats, from: number, to: number): number {
  let sum = 0;
  for (const [at, power] of blows) if (from < at && at <= to) sum += power;
  return sum;
}
