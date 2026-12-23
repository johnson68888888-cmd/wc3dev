// The court in a save and in the state hash: plain rows, with fighters by index and their bodies by id.
import type { Hasher } from '@wc3dev/core';
import { G } from '../sim/game-state.ts';
import { CRACKED } from '../units/guest.ts';
import { SOL } from '../units/units.ts';
import { type Cast, clearTides, type Member, TIDES } from './court.ts';
import { shell } from './wild.ts';

type SavedMember = Omit<Member, 's'> & { body: number; cd: number; mode: number; at: [number, number, number] };
type SavedCast = Omit<Cast, 'by' | 'struck'> & { by: number; struck: number[] };
export interface CourtSave {
  members: SavedMember[];
  casts: SavedCast[];
  marks: [number, { n: number; until: number }][];
  cracked: [number, { by: number; until: number }][];
  serial: number;
}
/** Live rows: copy them before the game goes on. */
export function courtSave(): CourtSave {
  const { members, casts, marks, serial } = TIDES;
  return {
    members: members.map(({ s, ...m }) => ({ ...m, body: s.id, cd: s.cd, mode: s.mode, at: [s.x, s.z, s.yaw] })),
    casts: casts.map(({ by, struck, ...c }) => ({ ...c, by: members.indexOf(by), struck: [...struck] })),
    marks: [...marks],
    cracked: [...CRACKED],
    serial,
  };
}
/** After the soldiers and the horde are back. */
export function courtLoad(save: CourtSave): void {
  courtReset();
  // a body too long dead is not in the save: the rows behind it move up
  const back: number[] = [];
  for (const { body, cd, mode, at, ...m } of save.members) {
    const [x, z, yaw] = at;
    const s = m.wild ? shell(m.id, body, x, z) : SOL.find((q) => q.id === body);
    if (!s) {
      back.push(-1);
      continue;
    }
    if (m.wild) Object.assign(s, { cd, mode, yaw, hp: m.hp, alive: !m.dead });
    TIDES.members.push({ ...m, s });
    back.push(TIDES.members.length - 1);
  }
  for (const { by, struck, ...c } of save.casts) {
    const m = TIDES.members[back[by]];
    if (m) TIDES.casts.push({ ...c, by: m, struck: new Set(struck) });
  }
  for (const [k, v] of save.marks) TIDES.marks.set(k, v);
  for (const [k, v] of save.cracked) CRACKED.set(k, v);
  TIDES.serial = save.serial;
  TIDES.time = G.time;
}
export function courtReset(): void {
  clearTides();
  TIDES.serial = 1;
  CRACKED.clear();
}
export function courtHash(h: Hasher): void {
  for (const m of TIDES.members) {
    if (!m.move && !m.dead && m.s.cd === 0 && m.veil === 0) continue;
    h.str(m.id).str(m.move).num(m.proxy).num(m.t).num(m.beats).num(m.s.cd).num(m.veil).num(m.dead).num(m.x).num(m.z);
    for (const w of Object.values(m.wait)) h.num(w);
  }
  for (const c of TIDES.casts) h.str(c.kind).num(c.t).num(c.x).num(c.z).num(c.stage).num(c.end).num(c.struck.size);
  for (const [k, v] of TIDES.marks) h.num(k).num(v.n);
}
