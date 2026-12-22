// UI selection and control groups: the selected soldiers / buildings / zombie and the numbered groups. The sim
// never reads them.

import type { Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import type { ZombieId } from '../sim/ids.ts';
import type { Soldier } from '../units/units.ts';
import { Z, ZSTATE, zRowOf } from '../zombies/zombies.ts';
import { BINDINGS } from './keymap.ts';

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
  if (isEmpty(s)) return false; // no Set iterator allocation on the per-frame path
  let changed = false;
  for (const u of s.units) {
    if (u.alive && units[u.slot] === u) continue;
    s.units.delete(u);
    changed = true;
  }
  for (const b of s.bs) {
    if (b.alive && buildings[b.id] === b && inspectable(b)) continue;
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

/** Whether control group n currently holds any live soldiers or buildings. */
/** The stored group that holds exactly the selection, -1 when none does. */
const holdsAll = <T>(g: ReadonlySet<T>, s: ReadonlySet<T>): boolean =>
  g.size === s.size && [...s].every((x) => g.has(x));

export const selGroup = (): number =>
  groups.findIndex((g) => (g.units.size || g.bs.size) && holdsAll(g.units, sel.units) && holdsAll(g.bs, sel.bs));

export function hasGroup(n: number): boolean {
  const g = groups[n];
  return !!g && !isEmpty(g);
}

/** The selection becomes group n. False when the group is empty (the selection is kept). */
export function groupRecall(n: number): boolean {
  const g = groups[n];
  if (!g || isEmpty(g)) return false;
  selClear();
  for (const b of g.bs) sel.bs.add(b);
  for (const s of g.units) sel.units.add(s);
  return true;
}

export function groupsClear(): void {
  for (const g of groups) clear(g);
}

export function selClear(): void {
  clear(sel);
  sub.kinds = '';
}

/** Kinds in the selection, first seen first: the live buildings', else the live soldiers' (the sorts never mix). */
export function subKeys(): string[] {
  const out: string[] = [];
  const add = (key: string): void => {
    if (!out.includes(key)) out.push(key);
  };
  for (const b of sel.bs) if (b.alive) add(b.def.key);
  if (!out.length) for (const s of sel.units) if (s.alive) add(s.def.key);
  return out;
}

/** The active subgroup: `key` is the highlighted kind, `kinds` the kinds it was valid for (a change resets it). */
const sub = { key: '', kinds: '' };

/** WC3 subgroup: the kind the card, portrait and hotkeys follow while several kinds are selected (orders still go to
 *  all). The first kind until Tab picks another; falls back to the first when the selection's kinds change (the
 *  active kind died, a new selection). Null when nothing of ours is selected. */
export function activeKey(): string | null {
  const keys = subKeys();
  const sig = keys.join();
  if (sig !== sub.kinds || !keys.includes(sub.key)) {
    sub.kinds = sig;
    sub.key = keys[0] ?? '';
  }
  return keys.length ? sub.key : null;
}

/** Tab / Shift+Tab: the next (`dir` 1) or previous (-1) kind becomes active, wrapping. False with fewer than two. */
export function subCycle(dir: 1 | -1): boolean {
  const keys = subKeys();
  if (keys.length < 2) return false;
  const at = keys.indexOf(activeKey() ?? '');
  sub.key = keys[(at + dir + keys.length) % keys.length];
  return true;
}

/** Kind tab click: makes `key` the active subgroup while keeping every selected unit or building. */
export function setSubgroup(key: string): boolean {
  const keys = subKeys();
  if (!keys.includes(key) || activeKey() === key) return false;
  sub.key = key;
  return true;
}

/** Whether a soldier or building of this kind belongs to the active subgroup. */
export const inSubgroup = (def: { key: string }): boolean => activeKey() === def.key;

/** The building whose details and commands the HUD shows: the first live one of the active kind. */
export function mainBuilding(): Building | null {
  const k = activeKey();
  for (const b of sel.bs) if (b.alive && b.def.key === k) return b;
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
  for (const p of sel.units) {
    x += p.x;
    z += p.z;
  }
  for (const p of sel.bs) {
    x += p.x;
    z += p.z;
  }
  return { x: x / n, z: z / n };
}
