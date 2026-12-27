// The visual rosters share their restore code with saves. Retain the objects underneath the
// rig and sound caches across snapshots, even when a death moves a row up in the roster.
import { REALM, type Sign } from '../arcane/realm.ts';
import { MAGES } from '../arcane/roster.ts';
import { SPIRES } from '../arcane/spires.ts';
import { arcaneLoad, arcaneSave } from '../arcane/state.ts';
import { ARENA, type Omen } from '../calamity/arena.ts';
import { calamityLoad, calamitySave } from '../calamity/state.ts';
import { FIGHTERS, TOWERS } from '../sky/roster.ts';
import { skyLoad, skySave } from '../sky/state.ts';
import { type Note, WAR } from '../sky/war.ts';
import { type Member, TIDES } from '../tide/court.ts';
import { courtLoad, courtSave } from '../tide/state.ts';
import { restoreStrokes, StrokeHistory } from './strokes.ts';

export class RealmsWriter {
  private readonly sky = new StrokeHistory<Note>();
  private readonly arcane = new StrokeHistory<Sign>();
  private readonly calamity = new StrokeHistory<Omen>();

  write() {
    const sky = skySave();
    const arcane = arcaneSave();
    const calamity = calamitySave();
    const notes = this.sky.diff(WAR.notes);
    const signs = this.arcane.diff(REALM.signs);
    const omens = this.calamity.diff(ARENA.omens);
    // An interruption is the only edit to an existing omen. Send the exact cut time.
    const cuts: number[] = [];
    for (let i = 0; i < omens.keep; i++) {
      const cut = ARENA.omens[i].cut;
      if (cut !== undefined) cuts.push(i, cut);
    }
    sky.war = { ...sky.war, notes: WAR.notes.slice(notes.keep), due: [] };
    // A pending trap is visible before it fires.
    arcane.realm = {
      ...arcane.realm,
      signs: REALM.signs.slice(signs.keep),
      due: REALM.due.filter((d) => d.deed === 'trapwait'),
    };
    calamity.arena = { ...calamity.arena, omens: ARENA.omens.slice(omens.keep), due: [] };
    const prev = TIDES.members.map((m) => [m.s.px, m.s.pz, m.s.pyaw]);
    return { sky, arcane, calamity, notes, signs, omens, cuts, prev, court: courtSave(), splashes: TIDES.splashes };
  }
}
type Realms = ReturnType<RealmsWriter['write']>;

function retain<T extends object>(rows: T[], key: (r: T) => number) {
  const former = new Map<number, T>();
  for (const row of rows) former.set(key(row), row);
  return () => {
    for (let i = 0; i < rows.length; i++) {
      const old = former.get(key(rows[i]));
      if (old && Object.getPrototypeOf(old) === Object.getPrototypeOf(rows[i])) rows[i] = Object.assign(old, rows[i]);
    }
  };
}
const who = (row: { who: number }) => row.who;
const site = (row: { own: number; x: number; z: number }) =>
  row.own >= 0 ? row.own : -1 - (row.x + 1024) * 4096 - row.z;
const key = (m: Member) => (m.wild ? -m.s.id - 1 : m.s.id);
function readTides(p: Realms): void {
  const restore = retain(TIDES.members, key);
  courtLoad(p.court);
  TIDES.splashes.push(...p.splashes);
  const back = new Map<Member, number>();
  for (let i = 0; i < TIDES.members.length; i++) {
    const m = TIDES.members[i];
    back.set(m, i);
    if (m.wild) [m.s.px, m.s.pz, m.s.pyaw] = p.prev[i];
  }
  restore();
  for (const c of TIDES.casts) c.by = TIDES.members[back.get(c.by) as number];
}
export function readRealms(p: Realms): void {
  const fighters = retain(FIGHTERS, who);
  const towers = retain(TOWERS, site);
  const mages = retain(MAGES, who);
  const spires = retain(SPIRES, site);
  // Restore before loading, since the load functions clear the previous arrays.
  p.sky.war.notes = restoreStrokes(WAR.notes, p.sky.war.notes, p.notes);
  p.arcane.realm.signs = restoreStrokes(REALM.signs, p.arcane.realm.signs, p.signs);
  const rows = restoreStrokes(ARENA.omens, p.calamity.arena.omens, p.omens);
  for (let k = 0; k < p.cuts.length; k += 2) rows[p.cuts[k]].cut = p.cuts[k + 1];
  p.calamity.arena.omens = rows;
  skyLoad(p.sky);
  arcaneLoad(p.arcane);
  calamityLoad(p.calamity);
  fighters();
  towers();
  mages();
  spires();
  readTides(p);
}
