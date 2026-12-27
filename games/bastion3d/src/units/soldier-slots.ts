// Living ids map to stable army slots. Claim the first free slot even after a save, a garrison
// transfer, a summon expiring or a corpse finishing its rise animation.
import type { FactionId } from '../data/factions.ts';
import { HUMAN } from '../sim/faction.ts';
import type { SoldierId } from '../sim/ids.ts';
import { endContacts, moveContact } from './army-contacts.ts';
import type { Soldier } from './units.ts';

export const SOL: Soldier[] = [];
export const SOL_IDS = { next: 1 };
const slots = new Map<SoldierId, number>();
let first = 0;

export function releaseSoldier(s: Soldier): void {
  s.alive = false;
  if (SOL[s.slot] !== s) return;
  slots.delete(s.id);
  first = Math.min(first, s.slot);
  moveContact(s);
}

export function indexSoldiers(): void {
  slots.clear();
  first = 0;
  for (const s of SOL) if (s.alive) slots.set(s.id, s.slot);
}

/** A corpse may clear during a later step. Never move the lower bound past it. */
export function freeSlot(): number {
  first = Math.min(first, SOL.length);
  while (first < SOL.length && SOL[first].alive) first++;
  let k = first;
  while (k < SOL.length && (SOL[k].alive || SOL[k].dying)) k++;
  return k;
}

export function enlistSoldier(s: Soldier): Soldier {
  endContacts();
  if (s.slot < SOL.length) slots.delete(SOL[s.slot].id);
  SOL[s.slot] = s;
  slots.set(s.id, s.slot);
  return s;
}

/** The living soldier of that id. */
export function soldierById(id: number): Soldier | undefined {
  const slot = slots.get(id as SoldierId);
  const s = slot === undefined ? undefined : SOL[slot];
  return s?.alive && s.id === id ? s : undefined;
}

export function uClear(): void {
  endContacts();
  SOL.length = 0;
  SOL_IDS.next = 1;
  indexSoldiers();
}

// Validation and execution consume the result synchronously. Each id is looked up once.
// Iterating occupied bits restores slot order without searching the full id list for each soldier.
const ordered: Soldier[] = [];
let marks = new Uint32Array(8);

export function orderedSoldiers(ids: readonly SoldierId[], f: FactionId = HUMAN): Soldier[] {
  if (ids.length === 1) {
    const s = soldierById(ids[0]);
    ordered.length = 0;
    if (s?.f === f) ordered[0] = s;
    return ordered;
  }
  if (marks.length * 32 < SOL.length) marks = new Uint32Array(Math.ceil(SOL.length / 16));
  let firstWord = marks.length;
  let lastWord = -1;
  for (let k = 0; k < ids.length; k++) {
    const s = soldierById(ids[k]);
    if (!s || s.f !== f) continue;
    const w = s.slot >>> 5;
    marks[w] |= 1 << (s.slot & 31);
    firstWord = Math.min(firstWord, w);
    lastWord = Math.max(lastWord, w);
  }
  let n = 0;
  for (let w = firstWord; w <= lastWord; w++) {
    let mask = marks[w];
    while (mask) {
      ordered[n++] = SOL[w * 32 + 31 - Math.clz32(mask & -mask)];
      mask &= mask - 1;
    }
    marks[w] = 0;
  }
  ordered.length = n;
  return ordered;
}
