// CooldownSweep: a radial shade over a button for the share of a cooldown / progress still to run, plus the seconds.
import type { JSX } from 'preact';

/** Share 0..1 of `total` still to run; 0 (nothing shown) when idle or total is not positive. */
export function sweepFraction(left: number, total: number): number {
  if (!(total > 0) || !(left > 0)) return 0;
  return Math.min(1, left / total);
}

/** Overlay for a positioned button: the angle comes from --cd (CSS conic-gradient), so a tick only repaints. A paused
 *  game does not change `left`, so the sweep stands still. */
export function CooldownSweep({ left, total }: { left: number; total: number }): JSX.Element | null {
  const f = sweepFraction(left, total);
  if (f === 0) return null;
  return (
    <i class="cd" style={`--cd:${f.toFixed(2)}`}>
      <b>{Math.ceil(left)}</b>
    </i>
  );
}
