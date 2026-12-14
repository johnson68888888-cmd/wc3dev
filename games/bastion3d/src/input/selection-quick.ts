// WC3 quick-select helpers over SOL / heroUnit (no DOM, not part of the sim).
import { SOL, type Soldier } from '../units/units.ts';

/** Every living soldier on the field, hero included (WC3 Ctrl+A / F2). */
export function armySoldiers(): Soldier[] {
  return SOL.filter((s) => s.alive && !s.dying);
}

/** Soldiers standing around: order 'stop' with no target, no path to walk and nothing queued (never the hero). */
export function idleSoldiers(): Soldier[] {
  return SOL.filter(
    (s) => s.alive && !s.dying && s.order.kind === 'stop' && s.tid === -1 && !s.path && !s.qn && !s.def.hero,
  );
}

/** The next idle soldier after `after` in slot order (wrapping), or undefined when none is idle. */
export function nextIdle(after: Soldier | undefined): Soldier | undefined {
  const idle = idleSoldiers();
  if (!idle.length) return undefined;
  const from = after ? after.slot : -1;
  return idle.find((s) => s.slot > from) ?? idle[0];
}

/** Remembers the last tap of `id` (a key's index); true when it repeats within `ms` (double tap). */
export function doubleTap(last: { id: number; t: number }, id: number, now: number, ms: number): boolean {
  const twice = last.id === id && now - last.t < ms;
  last.id = id;
  last.t = now;
  return twice;
}
