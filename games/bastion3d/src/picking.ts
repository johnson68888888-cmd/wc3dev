// Click, double-click and box selection: which soldier, zombie or building is under a screen point or in a rectangle.
import { V3 } from '@wc3dev/procgeo';
import { BLD, type Building } from './buildings.ts';
import { groundAt, toScreen } from './camera.ts';
import { SOLDIER } from './data/units.ts';
import { PLACE_VIEW } from './data/view.ts';
import { ZT } from './data/zombies.ts';
import { CELL, cellIdx, gBld, gBlock } from './grid.ts';
import { refresh } from './hud/state.ts';
import type { ZombieId } from './ids.ts';
import { sel, selClear } from './selection.ts';
import { SOL, type Soldier } from './units.ts';
import { Z, ZSTATE } from './zombies.ts';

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

/** Living zombie drawn nearest to screen point (x, y), bigger bodies picked from further away; -1 if none. */
export function zombieAt(x: number, y: number): number {
  let best = -1;
  let bd = 1;
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] === ZSTATE.dying) continue;
    const T = ZT[Z.type[i]];
    const [sx, sy, sz] = toScreen(Z.x[i], T.hitY * Z.sc[i] * PLACE_VIEW.zombiePickY, Z.z[i]);
    const r = PLACE_VIEW.pickPx * Math.max(1, T.rad / SOLDIER.rad);
    const d = ((sx - x) ** 2 + (sy - y) ** 2) / (r * r);
    if (sz <= 1 && d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

/** Building on the ground under screen point (x, y). */
function buildingAt(x: number, y: number): Building | null {
  const c = groundAt(x, y, _p) ? cellIdx(_p.x, _p.z) : -1;
  return c >= 0 && gBlock[c] === CELL.building ? BLD[gBld[c]] : null;
}

type Rect = readonly [x0: number, y0: number, x1: number, y1: number];
const SCREEN = (): Rect => [0, 0, innerWidth, innerHeight];

/** World point (x, z) is drawn inside the screen rectangle (and in front of the camera). */
function onScreen(x: number, z: number, r: Rect): boolean {
  const [sx, sy, sz] = toScreen(x, 1, z);
  return sz <= 1 && sx >= r[0] && sx <= r[2] && sy >= r[1] && sy <= r[3];
}

const soldiersIn = (r: Rect, like: Soldier | null): Soldier[] =>
  SOL.filter((s) => s.alive && (!like || s.def === like.def) && onScreen(s.x, s.z, r));
const buildingsIn = (r: Rect, like: Building | null): Building[] =>
  BLD.filter((b) => b.alive && (!like || b.def === like.def) && onScreen(b.x, b.z, r));

/** Selects the soldier nearest to screen point (x, y), else the zombie there, else the building; `add` toggles the
 *  soldier or building into the selection. A double click (`taps` 2) selects every one of that kind on screen. */
export function clickSelect(x: number, y: number, add: boolean, taps = 1): void {
  const s = soldierAt(x, y);
  if (s) {
    clickOne(sel.units, s, add, taps, () => soldiersIn(SCREEN(), s));
    return;
  }
  const zi = zombieAt(x, y);
  const b = zi < 0 ? buildingAt(x, y) : null;
  if (b) clickOne(sel.bs, b, add, taps, () => buildingsIn(SCREEN(), b));
  else if (!add || zi >= 0) selClear();
  if (zi >= 0) sel.z = { id: Z.id[zi] as ZombieId, row: zi };
}

/** Click on a soldier or building: select it alone, Shift toggles it, a double click takes `sameKind()`.
 *  Soldiers and buildings are never selected together. */
function clickOne<T>(set: Set<T>, one: T, add: boolean, taps: number, sameKind: () => T[]): void {
  if (!add || sel.z || !set.size) selClear();
  if (taps >= 2) for (const t of sameKind()) set.add(t);
  else if (add && set.has(one)) set.delete(one);
  else set.add(one);
}

/** Box select: the soldiers drawn inside the rectangle, or the buildings when it holds no soldier (WC3 order);
 *  added to the selection with `add` when they are the same sort. */
export function selectInRect(x0: number, y0: number, x1: number, y1: number, add: boolean): void {
  const r: Rect = [x0, y0, x1, y1];
  const units = soldiersIn(r, null);
  const bs = units.length || (add && sel.units.size) ? [] : buildingsIn(r, null);
  const set = units.length ? sel.units : sel.bs;
  if (!add || sel.z || !set.size) selClear();
  for (const u of units) sel.units.add(u);
  for (const b of bs) sel.bs.add(b);
}
