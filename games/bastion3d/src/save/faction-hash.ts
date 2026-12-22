// State hash of the factions (save/state-hash.ts): wallets and faction tags that differ from the defaults, brain
// memory, touches, the build deputy and, when on, the horde commander with each zombie's squad.

import type { Hasher } from '@wc3dev/core';
import type { Deputy } from '../ai/faction-state.ts';
import { horde } from '../ai/horde-state.ts';
import { BOSS } from '../boss/boss-state.ts';
import { BLD } from '../buildings/buildings.ts';
import { CITY } from '../data/ai.ts';
import { RES_KEYS } from '../data/factions.ts';
import { builderOf, CAMP_F, FLOW_F, fielderOf, HUMAN, SUPPORT_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { gRotBlock, terrData } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';

/** What faction tags add to the state: wallets beyond the player's gold and wood (those sit in state-hash's numbers),
 *  who is out before the end, and every building, soldier or zombie whose faction is not its default one. All of it is
 *  empty in a game where only the player builds, so such games keep their hash. */
const inactive = (f: number) => f === SUPPORT_F && !G.rules.allies;
export function sidesHash(h: Hasher): void {
  for (let f = 0; f < G.wallet.length; f++) walletHash(h, f);
  if (!G.over)
    for (let f = 0; f < G.out.length; f++)
      if (!inactive(f) && (G.out[f] || G.fellAll[f])) h.str('out').num(f).num(+G.fellAll[f]);
  for (const b of BLD) if (b.ai) h.str('ba').num(b.id);
  for (const s of SOL) if (s.ai) h.str('sa').num(s.id);
  tagsHash(h);
  nestsHash(h);
}

/** Faction f's resources that are not zero, but for the player's gold and wood. */
function walletHash(h: Hasher, f: number): void {
  for (const k of RES_KEYS) {
    const v = G.wallet[f][k];
    if (v && !(f === HUMAN && (k === 'gold' || k === 'wood'))) h.num(f).str(k).num(v);
  }
}

/** Buildings, soldiers and zombies whose faction is not their default one. */
function tagsHash(h: Hasher): void {
  for (const b of BLD) if (b.f !== builderOf(b.def.key)) h.str('bf').num(b.id).num(b.f);
  for (const s of SOL) if (s.f !== fielderOf(s.def.key)) h.str('sf').num(s.slot).num(s.f);
  for (let i = 0; i < Z.n; i++) if (Z.f[i] !== (Z.camp[i] ? CAMP_F : FLOW_F)) h.str('zf').num(i).num(Z.f[i]);
}

/** Spreading ground claims and enemy buildings not yet scouted (none outside the full horde faction). */
function nestsHash(h: Hasher): void {
  for (const b of BLD) if (b.claim || !b.seen) h.str('bc').num(b.id).num(b.claim).num(+b.seen);
}

/** Preserve the deputy-off hash when every control field is at its default. */
function controlHash(h: Hasher, d: Deputy): void {
  if (d.scope === 'buildings' && d.delay === 'default' && !d.announced && !d.held.length) return;
  h.str(d.scope).str(String(d.delay)).num(+d.announced).num(d.held.length);
  for (const r of d.held) h.num(r.id).num(r.slot).num(r.since).num(+r.repairOnly);
}

function cityHash(h: Hasher, d: Deputy): void {
  if (d.level !== 1 || d.reserve !== CITY.reserve || d.plans.length || d.reviewing || d.cursor || d.sides || d.stage) {
    h.str('city').num(d.level).num(d.reserve).num(+d.reviewing).num(d.cursor).num(d.sides).num(d.plans.length);
    h.num(d.stage);
    for (const p of d.plans) h.str(p.key).num(p.x).num(p.z);
  }
}

/** AI state per faction: brain memory, the touch record, the build deputy and its ruins, the horde commander. */
function pilotChanged(p: NonNullable<(typeof G.factions)[number]['pilot']>) {
  return p.on || !p.choose || p.thinks || p.retreat || p.camp !== -1;
}
export function factionsHash(h: Hasher): void {
  if (G.rules.allies) h.str('allies');
  for (let i = 0; i < G.factions.length; i++) if (!inactive(i)) factionHash(h, G.factions[i]);
  hordeHash(h);
}
function factionHash(h: Hasher, f: (typeof G.factions)[number]) {
  h.num(f.mem.thinks).num(f.mem.lastAct).num(f.mem.lastTarget);
  h.num(f.touch.step).num(f.touch.ids.length).num(f.touch.cells.length);
  for (const id of f.touch.ids) h.num(id);
  for (const c of f.touch.cells) h.num(c);
  const p = f.pilot;
  if (p && pilotChanged(p)) {
    h.str('heroPilot').num(+p.on).num(+p.choose).num(+p.retreat).num(p.camp);
    h.num(p.thinks).num(p.lastAct).num(p.lastTarget);
  }
  const d = f.deputy;
  if (!d) return;
  h.num(d.on ? 1 : 0)
    .str(d.style)
    .num(d.keep)
    .num(d.ruins.length);
  for (const r of d.ruins) h.num(r.id).num(r.t);
  controlHash(h, d);
  cityHash(h, d);
  armyHash(h, d);
}

/** The current act and any charge's locked heading affect the next decision. */
function kingHash(h: Hasher): void {
  if (BOSS.seq) h.str(BOSS.act).num(BOSS.t).num(BOSS.seq).num(+BOSS.fired).num(BOSS.atkCd).num(BOSS.roarT);
  if (BOSS.chargeT <= 0) return;
  for (let i = 0; i < Z.n; i++) if (Z.id[i] === G.bossId) h.num(Z.yaw[i]);
}

function armyHash(h: Hasher, d: Deputy): void {
  if (d.fullSteps) h.str('L4').num(d.fullSteps);
  const a = d.army;
  if (!a) return;
  h.str('army').num(+a.previous).num(a.phase).num(a.thinks).num(a.front).num(a.breach);
  for (const s of a.sides)
    h.num(s.pressure).num(s.fire).num(s.threat).num(s.tower).num(s.edge).num(s.distance).num(s.x).num(s.z);
  h.num(a.city.gold).num(a.city.wood).num(a.recruit.gold).num(a.recruit.wood).num(a.hero.gold).num(a.hero.wood);
  if (a.patrol.trips || a.patrol.hunt.searches || a.patrol.hunt.attempts || a.patrol.hunt.seen >= 0)
    h.str('patrol').str(JSON.stringify(a.patrol));
  const w = a.siege;
  h.num(w.target).num(w.since).num(w.hp).num(w.until).num(+w.release).num(+w.storm);
  h.num(a.ids.length);
  for (let i = 0; i < a.ids.length; i++) h.num(a.ids[i]).num(a.squad[i]);
  h.num(a.camp).num(a.nest).num(+a.push).num(+a.away).num(a.sorties).num(a.orders);
}

/** The horde commander, when on: what it saw, its picks and squads, and each zombie's squad. */
function hordeHash(h: Hasher): void {
  const c = horde();
  if (!c) return;
  kingHash(h);
  h.str(JSON.stringify(c.industry));
  if (c.summon) h.str('summon');
  h.num(c.last).num(c.seen.length).num(c.picks.length);
  for (const v of c.seen) h.num(v);
  for (const s of c.picks) h.num(s);
  if (c.prepared) h.num(c.prepared);
  for (const q of c.sq) {
    if (q.nest !== undefined) h.num(q.nest);
    h.num(q.side)
      .num(q.hold ? 1 : 0)
      .num(q.rally)
      .num(q.t);
  }
  for (const a of c.army) h.num(a);
  h.arr(Z.sq, Z.n);
  h.arr(Z.duty, Z.n);
  if (!c.full) return;
  h.num(c.stage);
  if (c.lane) h.str('lane').num(c.lane.src).num(c.lane.x).num(c.lane.z).num(c.lane.len).num(c.lane.d);
  h.num(c.mutations.length);
  for (const key of c.mutations) h.str(key);
  h.num(c.research.length);
  for (const r of c.research) h.num(r.pool).str(r.key).num(r.end);
  h.arr(terrData); // the rot ground
  h.arr(gRotBlock);
}
