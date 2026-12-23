// The forge's war in a save and in the state hash: plain rows. Fighters and towers are plain fields that get their
// class back; blows of one move that share a set of the struck still share it afterwards (structured clone keeps that).
import type { Hasher } from '@wc3dev/core';
import { isForm } from '../data/sky-boss.ts';
import { Emperor } from './emperor.ts';
import { Fighter } from './fighter.ts';
import { WORKS, type Works } from './grid.ts';
import { clearRoster, FIGHTERS, TOWERS } from './roster.ts';
import { Tower } from './tower.ts';
import { clearWar, WAR } from './war.ts';

type Row = Record<string, unknown>;
export interface SkySave {
  war: typeof WAR;
  fighters: Row[];
  towers: Row[];
  works: Works[];
}
const fields = (o: object): Row => ({ ...o });
/** Live rows: copy them before the game goes on. */
export function skySave(): SkySave {
  return { war: WAR, fighters: FIGHTERS.map(fields), towers: TOWERS.map(fields), works: WORKS };
}
const revive = <T extends object>(kind: { prototype: T }, row: Row): T =>
  Object.assign(Object.create(kind.prototype) as T, row);
export function skyLoad(save: SkySave): void {
  skyReset();
  Object.assign(WAR, save.war);
  for (const row of save.fighters) FIGHTERS.push(revive(isForm(String(row.id)) ? Emperor : Fighter, row));
  for (const row of save.towers) TOWERS.push(revive(Tower, row));
  WORKS.push(...save.works);
}
export function skyReset(): void {
  clearRoster();
  WORKS.length = 0;
  clearWar();
  WAR.time = 0;
  WAR.serial = 1;
}
export function skyHash(h: Hasher): void {
  const { shots, due, lifts } = WAR;
  if (!FIGHTERS.length && !TOWERS.length && !WORKS.length && !shots.length && !due.length && !lifts.length) return;
  h.num(WAR.time).num(WAR.serial).num(WAR.dealt);
  for (const f of FIGHTERS) {
    h.str(f.id)
      .str(f.clip)
      .num(f.who)
      .num(f.key)
      .num(f.t)
      .num(f.hp)
      .num(f.might)
      .num(f.mark)
      .num(f.x)
      .num(f.z)
      .num(f.yaw);
    if (f instanceof Emperor) h.num(f.charge).num(Number(f.full));
  }
  for (const w of WORKS)
    h.num(w.id).num(Number(w.off)).num(Number(w.run)).num(w.wait).num(w.cool).num(w.left).num(w.gone);
  for (const w of TOWERS) h.str(w.id).num(w.t).num(w.mark).num(w.yaw).num(w.pitch).num(w.shots);
  for (const s of shots) h.str(s.kind).num(s.t).num(s.x).num(s.y).num(s.z).num(s.mark).num(s.struck.size);
  for (const d of due) h.str(d.deed.do).num(d.at).num(d.by.who);
  for (const l of lifts) h.num(l.at).num(l.keys.size);
}
