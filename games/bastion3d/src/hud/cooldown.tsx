// CooldownSweep: a radial shade over a button for the share of a cooldown / progress still to run, plus the seconds.
import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

/** Share 0..1 of `total` still to run; 0 (nothing shown) when idle or total is not positive. */
export function sweepFraction(left: number, total: number): number {
  if (!(total > 0) || !(left > 0)) return 0;
  return Math.min(1, left / total);
}

/** Overlay for a positioned button: the angle comes from --cd (CSS conic-gradient), so a tick only repaints. A paused
 *  game does not change `left`, so the sweep stands still. */
export function CooldownSweep({
  left,
  total,
  skill,
}: {
  left: number;
  total: number;
  skill?: boolean;
}): JSX.Element | null {
  const f = sweepFraction(left, total);
  const shade = useRef<HTMLElement>(null);
  const cooling = !!skill && f > 0;
  const wasCooling = useRef(false);
  useLayoutEffect(() => {
    if (cooling) shade.current?.classList.remove('ready');
    else if (wasCooling.current && skill) shade.current?.classList.add('ready');
    wasCooling.current = cooling;
  }, [cooling, skill]);
  if (!skill && !f) return null;
  return (
    <i ref={shade} class="cd" style={`--cd:${f.toFixed(4)}`}>
      {(skill === undefined || (skill && left >= 1)) && <b>{Math.ceil(left)}</b>}
    </i>
  );
}
