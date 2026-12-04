// UI selection: selected soldiers and building. The sim never reads it.

interface Selectable {
  alive: boolean;
}
interface SelUnit extends Selectable {
  slot: number;
}
interface SelBuilding extends Selectable {
  id: number;
}
export const sel = { units: new Set<SelUnit>(), b: null as SelBuilding | null };

/** Drops what died or was replaced by a new game (`units[s.slot] !== s`). True if the selection changed. */
export function selPrune(units: readonly unknown[], buildings: readonly unknown[]): boolean {
  let changed = false;
  for (const s of sel.units) {
    if (s.alive && units[s.slot] === s) continue;
    sel.units.delete(s);
    changed = true;
  }
  if (sel.b && !(sel.b.alive && buildings[sel.b.id] === sel.b)) {
    sel.b = null;
    changed = true;
  }
  return changed;
}
