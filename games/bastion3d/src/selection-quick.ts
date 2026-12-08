// WC3 quick-select helpers over SOL / heroUnit and session camera bookmarks (no DOM, not part of the sim).
import { SOL, type Soldier } from './units.ts';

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

export interface CamPose {
  tx: number;
  tz: number;
  tdist: number;
  tyaw: number;
}
/** Camera bookmarks F5–F8 (session state: the sim never reads them). */
export const camMarks: (CamPose | null)[] = [null, null, null, null];

export function camMarksClear(): void {
  camMarks.fill(null);
}

export function camMarkSave(n: number, cam: CamPose): void {
  if (n < 0 || n >= camMarks.length) return;
  camMarks[n] = { tx: cam.tx, tz: cam.tz, tdist: cam.tdist, tyaw: cam.tyaw };
}

/** Moves the camera targets to bookmark n; false when it is empty. */
export function camMarkRecall(n: number, cam: CamPose): boolean {
  const m = camMarks[n];
  if (!m) return false;
  cam.tx = m.tx;
  cam.tz = m.tz;
  cam.tdist = m.tdist;
  cam.tyaw = m.tyaw;
  return true;
}
