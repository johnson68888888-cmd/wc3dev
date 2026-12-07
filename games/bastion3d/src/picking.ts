// Click, double-click and box selection: which soldier or building is under a screen point or inside a rectangle.
import { V3 } from '@wc3dev/procgeo';
import { BLD, type Building } from './buildings.ts';
import { groundAt, toScreen } from './camera.ts';
import { PLACE_VIEW } from './data/view.ts';
import { CELL, cellIdx, gBld, gBlock } from './grid.ts';
import { refresh } from './hud/state.ts';
import { sel, selClear } from './selection.ts';
import { SOL, type Soldier } from './units.ts';

const _p = new V3();

export function selectNone(): void {
  selClear();
  refresh();
}

/** Live soldier drawn nearest to screen point (x, y), within `PLACE_VIEW.pickPx`. */
function soldierAt(x: number, y: number): Soldier | null {
  let best: Soldier | null = null;
  let bd = PLACE_VIEW.pickPx ** 2;
  for (const s of SOL) {
    if (!s.alive) continue;
    const [sx, sy, sz] = toScreen(s.x, 1, s.z);
    const d = (sx - x) ** 2 + (sy - y) ** 2;
    if (sz <= 1 && d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** Building on the ground under screen point (x, y). */
function buildingAt(x: number, y: number): Building | null {
  const c = groundAt(x, y, _p) ? cellIdx(_p.x, _p.z) : -1;
  return c >= 0 && gBlock[c] === CELL.building ? BLD[gBld[c]] : null;
}

/** Adds the live soldiers drawn inside the screen rectangle, only those of `like`'s kind if given. */
function addInRect(x0: number, y0: number, x1: number, y1: number, like: Soldier | null): void {
  for (const s of SOL) {
    if (!s.alive || (like && s.def !== like.def)) continue;
    const [sx, sy, sz] = toScreen(s.x, 1, s.z);
    if (sz <= 1 && sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) sel.units.add(s);
  }
}

/** Selects the soldier nearest to screen point (x, y), else the building there; `add` toggles the soldier into the
 *  selection. A double click (`taps` 2) selects every soldier of that kind on screen. */
export function clickSelect(x: number, y: number, add: boolean, taps = 1): void {
  const s = soldierAt(x, y);
  const b = s ? null : buildingAt(x, y);
  if (!add || b) selClear();
  if (b) sel.b = b;
  if (!s) return;
  sel.b = null;
  if (taps >= 2) addInRect(0, 0, innerWidth, innerHeight, s);
  else if (add && sel.units.has(s)) sel.units.delete(s);
  else sel.units.add(s);
}

/** Box select: the soldiers drawn inside the rectangle, added to the selection with `add`. */
export function selectInRect(x0: number, y0: number, x1: number, y1: number, add: boolean): void {
  if (!add) selClear();
  sel.b = null;
  addInRect(x0, y0, x1, y1, null);
}
