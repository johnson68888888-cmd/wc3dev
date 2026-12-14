// Selection decisions without DOM or camera: pick radii, screen rectangles, click and box selection rules.
import { SOLDIER } from '../data/units.ts';
import { LOOT_VIEW, PLACE_VIEW } from '../data/view.ts';

/** Screen rectangle [x0, y0, x1, y1], px. */
export type Rect = readonly [x0: number, y0: number, x1: number, y1: number];

/** Squared screen distance a soldier pick may reach. */
export const soldierPickD2 = (): number => PLACE_VIEW.pickPx ** 2;

/** Pick radius, px, of a zombie of body radius `rad`: bigger bodies are picked from further away. */
export function zombiePickR(rad: number): number {
  return PLACE_VIEW.pickPx * Math.max(1, rad / SOLDIER.rad);
}

/** Squared distance from (sx, sy) to (x, y), in units of the pick radius `r` squared (1 = at the edge). */
export function pickRatio(sx: number, sy: number, x: number, y: number, r: number): number {
  return ((sx - x) ** 2 + (sy - y) ** 2) / (r * r);
}

/** Pick ratio (1 = at the edge) of an item on the ground whose gem is drawn at (sx, sy), depth sz, for a click at
 *  (x, y); never picked behind the camera. */
export function dropPickRatio(sx: number, sy: number, sz: number, x: number, y: number): number {
  return sz > 1 ? Number.POSITIVE_INFINITY : pickRatio(sx, sy, x, y, LOOT_VIEW.pickPx);
}

/** What a right click / long press is aimed at (WC3 smart order): a zombie, else an item on the ground, else the
 *  ground. */
export function smartTarget(zombieHit: boolean, dropHit: boolean): 'zombie' | 'drop' | 'ground' {
  if (zombieHit) return 'zombie';
  return dropHit ? 'drop' : 'ground';
}

/** Height above the ground, m, a zombie is aimed at: its chest. */
export function zombieAimY(hitY: number, scale: number): number {
  return hitY * scale * PLACE_VIEW.zombiePickY;
}

/** Screen point (sx, sy) with depth `sz` is in front of the camera and inside the rectangle. */
export function inRect(sx: number, sy: number, sz: number, r: Rect): boolean {
  return sz <= 1 && sx >= r[0] && sx <= r[2] && sy >= r[1] && sy <= r[3];
}

/** What a click may change of the selection. */
export interface PickSel<U, B> {
  units: Set<U>;
  bs: Set<B>;
  z: unknown;
}

/** Click on a soldier or building: select it alone, Shift toggles it, a double click takes `sameKind()`.
 *  Soldiers and buildings are never selected together. */
export function clickOne<T>(
  set: Set<T>,
  one: T,
  add: boolean,
  taps: number,
  zSelected: boolean,
  clear: () => void,
  sameKind: () => T[],
): void {
  if (!add || zSelected || !set.size) clear();
  if (taps >= 2) for (const t of sameKind()) set.add(t);
  else if (add && set.has(one)) set.delete(one);
  else set.add(one);
}

/** Click on a zombie or empty ground: with Shift the selection stays unless a zombie was hit; true = clear it. */
export function clickClears(add: boolean, zombieHit: boolean): boolean {
  return !add || zombieHit;
}

/** Box select result: the soldiers hit, or the buildings when none (WC3 order); `add` keeps the old selection only
 *  when the new things are of the same sort;
 *  a shift box that hits nothing leaves the selection untouched. */
export function boxSelect<U, B>(
  sel: PickSel<U, B>,
  units: readonly U[],
  buildingsIn: () => readonly B[],
  add: boolean,
  clear: () => void,
): void {
  const bs = units.length || (add && sel.units.size) ? [] : buildingsIn();
  if (add && !units.length && !bs.length) return;
  const set: Set<unknown> = units.length ? sel.units : sel.bs;
  if (!add || sel.z || !set.size) clear();
  for (const u of units) sel.units.add(u);
  for (const b of bs) sel.bs.add(b);
}
