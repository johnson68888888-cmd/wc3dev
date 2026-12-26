// The arcane court's war in a save and in the state hash: plain rows, which get their class back.
import type { Hasher } from '@wc3dev/core';
import { isLord } from '../data/arcane.ts';
import { Lord } from './lord.ts';
import { Mage } from './mage.ts';
import { EMBERS, FROST, SEALS, WELLS } from './marks.ts';
import { REALM } from './realm.ts';
import { MAGES } from './roster.ts';
import { SPIRES, Spire } from './spires.ts';
import { clearRoll } from './step.ts';
import { TRIOS } from './trio.ts';
import { WARDS } from './wards.ts';
import { SHELTER } from './weaver.ts';

type Row = Record<string, unknown>;
/** Everything kept by a foe's key or a fighter's number. */
const BOOKS = { frost: FROST, embers: EMBERS, seals: SEALS, shelter: SHELTER, trios: TRIOS };
export interface ArcaneSave {
  realm: typeof REALM;
  mages: Row[];
  spires: Row[];
  wells: typeof WELLS;
  wards: typeof WARDS;
  books: typeof BOOKS;
}
/** Live rows: copy them before the game goes on. */
export const arcaneSave = (): ArcaneSave => ({
  realm: REALM,
  mages: MAGES.map((m) => ({ ...m })),
  spires: SPIRES.map((s) => ({ ...s })),
  wells: WELLS,
  wards: WARDS,
  books: BOOKS,
});
export function arcaneReset(): void {
  clearRoll();
  REALM.time = 0;
  REALM.serial = 1;
}
export function arcaneLoad(save: ArcaneSave): void {
  arcaneReset();
  Object.assign(REALM, save.realm);
  for (const row of save.mages) {
    const kind = isLord(row.id as Mage['id']) ? Lord : Mage;
    MAGES.push(Object.assign(Object.create(kind.prototype) as Mage, row));
  }
  for (const row of save.spires) SPIRES.push(Object.assign(Object.create(Spire.prototype) as Spire, row));
  WELLS.push(...save.wells);
  WARDS.push(...save.wards);
  for (const name of Object.keys(BOOKS) as (keyof typeof BOOKS)[])
    for (const [key, page] of save.books[name]) (BOOKS[name] as Map<number, unknown>).set(key, page);
}
export function arcaneHash(h: Hasher): void {
  const { shots, due, strips, signs } = REALM;
  if (!MAGES.length && !SPIRES.length && !shots.length && !due.length && !strips.length && !signs.length) return;
  h.num(REALM.time).num(REALM.serial).num(REALM.healed);
  for (const m of MAGES) {
    h.str(m.id).str(m.clip).num(m.who).num(m.key).num(m.t).num(m.hp).num(m.might).num(m.mark);
    h.num(m.x).num(m.z).num(m.yaw).num(m.rest).num(m.shield).num(m.turned).num(m.lights).num(m.casts);
  }
  for (const s of shots) h.str(s.kind).num(s.t).num(s.x).num(s.y).num(s.z).num(s.mark).num(s.struck.size);
  for (const d of due) {
    h.str(d.deed).num(d.at).num(d.by.who);
    if (d.by.who) continue;
    h.num(d.by.f).str(d.by.atk).num(d.cast).num(d.x).num(d.z).num(d.yaw).num(d.dmg).num(d.size);
    for (const k of d.keys) h.num(k);
  }
  for (const s of strips) h.num(s.until).num(s.next);
  for (const s of SPIRES) h.str(s.id).num(s.own).num(s.t).num(s.mark).num(s.charge).num(s.yaw);
  for (const w of WELLS) h.num(w.x).num(w.z).num(w.fed);
  for (const w of WARDS) h.num(w.until).num(w.left).num(w.held);
  h.num(FROST.size).num(EMBERS.size).num(SEALS.size).num(SHELTER.size);
}
