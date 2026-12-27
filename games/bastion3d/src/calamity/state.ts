// The calamities' fight in a save and in the state hash. Everything in it is plain data; those who fight get their
// class back. Blows of one move that share a list of the struck still share it afterwards (structured clone does).
import type { Hasher } from '@wc3dev/core';
import { ARENA, clearArena } from './arena.ts';
import type { Calamity } from './calamity.ts';
import { rememberLens } from './lens.ts';
import { LAIRS, type Nest } from './nest.ts';
import { Coffin, Retinue } from './retinue.ts';
import { HUNTERS } from './roll.ts';
import { ROSTER } from './roster.ts';
import { Servant } from './servant.ts';
import { PaleWidow } from './widow.ts';

export interface CalamitySave {
  arena: typeof ARENA;
  hunters: Calamity[];
  lairs: Nest[];
}
/** Live objects: copy them before the game goes on. */
export const calamitySave = (): CalamitySave => ({ arena: ARENA, hunters: HUNTERS, lairs: LAIRS });
const revive = <T extends object>(kind: { prototype: T }, row: object): T =>
  Object.assign(Object.create(kind.prototype) as T, row);
export function calamityLoad(save: CalamitySave): void {
  calamityReset();
  Object.assign(ARENA, save.arena);
  LAIRS.push(...save.lairs);
  for (const o of ARENA.omens) rememberLens(o.lens);
  for (const d of ARENA.due) rememberLens(d.hand.lens);
  for (const n of LAIRS) rememberLens(n.lens);
  for (const row of save.hunters) {
    rememberLens(row.hand.lens);
    const m = revive(ROSTER[row.form], row);
    if (m instanceof PaleWidow) {
      const { servants, coffins } = m.retinue;
      const own = new Retinue();
      own.servants.push(...servants.map((s) => revive(Servant, s)));
      own.coffins.push(...coffins.map((c) => revive(Coffin, c)));
      own.muster();
      Object.assign(m, { retinue: own });
    }
    HUNTERS.push(m);
  }
}
export function calamityReset(): void {
  HUNTERS.length = 0;
  LAIRS.length = 0;
  clearArena();
  Object.assign(ARENA, { time: 0, serial: 1, next: 1 });
}
/** Every field of plain data, in the order it was set, whatever it holds; `seen` stops at what has been told. */
function tell(h: Hasher, v: unknown, seen: Set<object>): void {
  if (typeof v === 'number') h.num(v);
  else if (typeof v === 'string') h.str(v);
  else if (typeof v === 'boolean') h.num(v ? 1 : 0);
  else if (typeof v !== 'object' || !v) h.num(-1);
  else if (!seen.has(v)) {
    seen.add(v);
    tellEach(h, v, seen);
  }
}
function tellEach(h: Hasher, v: object, seen: Set<object>): void {
  if (v instanceof Map || v instanceof Set || Array.isArray(v)) {
    for (const own of v) tell(h, own, seen);
    return;
  }
  for (const [k, own] of Object.entries(v)) if (own !== undefined) tell(h.str(k), own, seen);
}
export function calamityHash(h: Hasher): void {
  const { omens, due, lifts, tolls, pacts, dealt, felled, healed, serial, next } = ARENA;
  if (!HUNTERS.length && !LAIRS.length && !omens.length && !due.length && next === 1) return;
  h.str('calamity');
  tell(h, [due, lifts, tolls, pacts, dealt, felled, healed, serial, next, omens.length, LAIRS, HUNTERS], new Set());
}
