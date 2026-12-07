// UI selection and control groups: the selected soldiers / buildings / zombie and the numbered groups. The sim
// never reads them.
import type { Building } from './buildings.ts';
import { BINDINGS } from './data/bindings.ts';
import type { ZombieId } from './ids.ts';
import type { Soldier } from './units.ts';
import { Z, ZSTATE, zRowOf } from './zombies.ts';

/** A selected zombie: its id and last known row (rows move when zombies are removed). */
export type ZombieRef = { id: ZombieId; row: number };
/** Soldiers, or buildings, or one zombie (looked at only: never in a group, takes no orders). */
export type Selection = { units: Set<Soldier>; bs: Set<Building>; z: ZombieRef | null };
const empty = (): Selection => ({ units: new Set(), bs: new Set(), z: null });
const isEmpty = (s: Selection): boolean => !s.units.size && !s.bs.size && !s.z;
function clear(s: Selection): void {
  s.units.clear();
  s.bs.clear();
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
  for (const b of s.bs) {
    if (b.alive && buildings[b.id] === b) continue;
    s.bs.delete(b);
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

/** Group n becomes the selection, or with `add` the selection joins it (soldiers and buildings never share a
 *  group: adding the other sort replaces it). False when nothing of ours is selected. */
export function groupStore(n: number, add: boolean): boolean {
  const g = groups[n];
  if (!g || isEmpty(sel) || sel.z) return false;
  const mixed = (sel.bs.size > 0 && g.units.size > 0) || (sel.units.size > 0 && g.bs.size > 0);
  if (!add || mixed) clear(g);
  for (const b of sel.bs) g.bs.add(b);
  for (const s of sel.units) g.units.add(s);
  return true;
}

/** The selection becomes group n. False when the group is empty (the selection is kept). */
export function groupRecall(n: number): boolean {
  const g = groups[n];
  if (!g || isEmpty(g)) return false;
  clear(sel);
  for (const b of g.bs) sel.bs.add(b);
  for (const s of g.units) sel.units.add(s);
  return true;
}

export function groupsClear(): void {
  for (const g of groups) clear(g);
}

export function selClear(): void {
  clear(sel);
}

/** The building whose details and commands the HUD shows: the first selected one still standing. */
export function mainBuilding(): Building | null {
  for (const b of sel.bs) if (b.alive) return b;
  return null;
}

/** The town hall is the main building: only then the card offers the build menu. */
export const ccSelected = (): boolean => mainBuilding()?.def.key === 'cc';

/** Selected live buildings of the main building's kind: the ones a train / upgrade command goes to. */
export function sameKindBuildings(): Building[] {
  const m = mainBuilding();
  return m ? [...sel.bs].filter((b) => b.alive && b.def === m.def) : [];
}

/** Where the selection stands: the mean position of its soldiers and buildings, or the zombie; null when empty. */
export function selCenter(): { x: number; z: number } | null {
  const zi = sel.z ? selZombieRow(sel.z) : -1;
  if (zi >= 0) return { x: Z.x[zi], z: Z.z[zi] };
  const n = sel.units.size + sel.bs.size;
  if (!n) return null;
  let x = 0;
  let z = 0;
  for (const p of [...sel.units, ...sel.bs]) {
    x += p.x;
    z += p.z;
  }
  return { x: x / n, z: z / n };
}
