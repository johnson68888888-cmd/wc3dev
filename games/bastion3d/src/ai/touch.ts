// Player commands come first (roadmap 5.4): what a faction's own commands touched before a step; that faction's
// brain leaves those buildings and cells alone in the step. Brains' commands run marked, so they touch nothing.

import { G } from '../sim/game-state.ts';

/** True while a brain's command runs (ai/issue.ts). */
export const ISSUE = { ai: false };

/** The touch record of faction f, emptied when it belongs to an earlier step. */
function touchOf(f: number) {
  const t = G.factions[f].touch;
  if (t.step !== G.step) {
    t.step = G.step;
    t.ids.length = 0;
    t.cells.length = 0;
  }
  return t;
}

/** Records that a command of faction f touched building `id` and, for builds and demolitions, `cells`. */
export function touchMark(f: number, id: number, cells: readonly number[] = []): void {
  if (ISSUE.ai) return;
  const t = touchOf(f);
  if (id >= 0) t.ids.push(id);
  for (const c of cells) t.cells.push(c);
}

/** The step's touch record of faction f, or null when its commands touched nothing before this step. Read inside a
 *  step (G.step already advanced). */
function current(f: number) {
  const t = G.factions[f].touch;
  return t.step === G.step - 1 ? t : null;
}

export function touchedId(f: number, id: number): boolean {
  return current(f)?.ids.includes(id) ?? false;
}

/** True when any of `cells` was touched by faction f's commands before this step. */
export function touchedCells(f: number, cells: readonly number[]): boolean {
  const t = current(f);
  if (!t) return false;
  for (const c of cells) if (t.cells.includes(c)) return true;
  return false;
}
