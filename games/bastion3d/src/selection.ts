// UI selection and control groups: the selected soldiers / building / zombie and the numbered groups. The sim never
// reads them.
import type { Building } from './buildings.ts';
import { BINDINGS } from './data/bindings.ts';
import type { ZombieId } from './ids.ts';
import type { Soldier } from './units.ts';
import { Z, ZSTATE, zRowOf } from './zombies.ts';

/** A selected zombie: its id and last known row (rows move when zombies are removed). */
export type ZombieRef = { id: ZombieId; row: number };
/** Soldiers, or one building, or one zombie (looked at only: never in a group, takes no orders). */
export type Selection = { units: Set<Soldier>; b: Building | null; z: ZombieRef | null };
const empty = (): Selection => ({ units: new Set(), b: null, z: null });
const isEmpty = (s: Selection): boolean => !s.units.size && !s.b && !s.z;
function clear(s: Selection): void {
  s.units.clear();
  s.b = null;
  s.z = null;
}

export const sel: Selection = empty();
/** Control groups; group n is recalled by the nth `group` key. */
export const groups: readonly Selection[] = Array.from({ length: BINDINGS.group.length }, empty);

/** Drops what died or was replaced by a new game (`units[s.slot] !== s`). True if it changed. */
function prune(s: Selection, units: readonly unknown[], buildings: readonly unknown[]): boolean {
  let changed = false;
  for (const u of s.units) {
    if (u.alive && units[u.slot] === u) continue;
    s.units.delete(u);
    changed = true;
  }
  if (s.b && !(s.b.alive && buildings[s.b.id] === s.b)) {
    s.b = null;
    changed = true;
  }
  if (s.z && selZombieRow(s.z) < 0) {
    s.z = null;
    changed = true;
  }
  return changed;
}

/** Row of a selected zombie while it lives (the ref follows its row), else -1. */
export function selZombieRow(r: ZombieRef): number {
  r.row = zRowOf(r.id, r.row);
  return r.row >= 0 && Z.state[r.row] !== ZSTATE.dying ? r.row : -1;
}

/** Prunes the selection and every group. True if anything changed (the HUD shows both). */
export function selPrune(units: readonly unknown[], buildings: readonly unknown[]): boolean {
  let changed = prune(sel, units, buildings);
  for (const g of groups) changed = prune(g, units, buildings) || changed;
  return changed;
}

/** Group n becomes the selection, or with `add` the selected soldiers join it. False when nothing of ours is
 *  selected. */
export function groupStore(n: number, add: boolean): boolean {
  const g = groups[n];
  if (!g || isEmpty(sel) || sel.z) return false;
  if (!add || sel.b) g.units.clear();
  g.b = sel.b;
  for (const s of sel.units) g.units.add(s);
  return true;
}

/** The selection becomes group n. False when the group is empty (the selection is kept). */
export function groupRecall(n: number): boolean {
  const g = groups[n];
  if (!g || isEmpty(g)) return false;
  clear(sel);
  sel.b = g.b;
  for (const s of g.units) sel.units.add(s);
  return true;
}

export function groupsClear(): void {
  for (const g of groups) clear(g);
}

export function selClear(): void {
  clear(sel);
}

/** Where the selection stands: its soldiers' mean position or the building; null when nothing is selected. */
export function selCenter(): { x: number; z: number } | null {
  if (sel.b) return { x: sel.b.x, z: sel.b.z };
  const zi = sel.z ? selZombieRow(sel.z) : -1;
  if (zi >= 0) return { x: Z.x[zi], z: Z.z[zi] };
  if (!sel.units.size) return null;
  let x = 0;
  let z = 0;
  for (const s of sel.units) {
    x += s.x;
    z += s.z;
  }
  return { x: x / sel.units.size, z: z / sel.units.size };
}
