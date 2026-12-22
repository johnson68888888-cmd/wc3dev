// Public wave announcements and live sight only. The commander publishes a plan, never issues orders.

import { BLD } from '../buildings/buildings.ts';
import { DEPUTY, HORDE } from '../data/ai.ts';
import { ARMY as A, PHASE, QUOTAS } from '../data/army.ts';
import type { FactionId } from '../data/factions.ts';
import { HERO } from '../data/hero.ts';
import { HERO_AI } from '../data/hero-ai.ts';
import { UDEF } from '../data/units.ts';
import { ZT } from '../data/zombies.ts';
import { heroUnit } from '../heroes/hero.ts';
import { E, EV } from '../sim/events.ts';
import { canHit, HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import type { ArmyState, Sector } from './army-state.ts';
import { playerDeputy } from './control-state.ts';
import { canFieldRifle } from './deputy-recruit.ts';
import { sideOf } from './horde-sense.ts';

function towers(f: FactionId, sides: Sector[]): void {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.f !== f || !b.alive || !b.done) continue;
    const side = sides[sideOf(b.x, b.z)];
    const st = b.st;
    if (st.range && st.dmg && st.rate) side.fire += (st.dmg * (st.multi ?? 1)) / st.rate;
    if (b.def.key === 'tower' || (side.tower < 0 && (b.def.wall || st.range))) side.tower = i;
    side.edge = Math.max(side.edge, Math.hypot(b.x - CAMP.x, b.z - CAMP.z) + b.def.w / 2);
  }
}

function incoming(f: FactionId, sides: Sector[]): void {
  const n = zGather(CAMP.x, CAMP.z, HERO_AI.threatR);
  const hits = zHits();
  for (let k = 0; k < n; k++) {
    const i = hits[k];
    if (Z.state[i] !== ZSTATE.active || !canHit(f, Z.f[i]) || !zInSight(i)) continue;
    const x = Z.x[i];
    const z = Z.z[i];
    const s = sides[sideOf(x, z)];
    s.pressure += ZT[Z.type[i]].dmg;
    const d = (x - CAMP.x) ** 2 + (z - CAMP.z) ** 2;
    if (d >= s.distance) continue;
    s.distance = d;
    s.x = x;
    s.z = z;
  }
}

export function survey(f: FactionId, sides: Sector[], mask: number): number {
  for (let i = 0; i < sides.length; i++) {
    const s = sides[i];
    s.pressure = s.fire = 0;
    s.tower = -1;
    s.edge = 0;
    s.distance = HERO_AI.threatR ** 2;
    s.x = CAMP.x;
    s.z = CAMP.z;
  }
  towers(f, sides);
  incoming(f, sides);
  let front = 0;
  for (let i = 0; i < sides.length; i++) {
    const s = sides[i];
    const warning = mask & (1 << i) ? A.warning : 0;
    s.threat = (1 + s.pressure + warning) / (HERO_AI.gunDps + s.fire);
    if (s.threat > sides[front].threat) front = i;
  }
  return front;
}

export function travel(s: Soldier, x: number, z: number): number {
  const out = Math.hypot(x - s.x, z - s.z);
  const approach = Math.min(out, s.def.range);
  const way = out + Math.hypot(x - CAMP.x, z - CAMP.z) - 2 * approach;
  return (way * A.detour) / s.def.spd + A.margin + A.command;
}

function recallTime(a: ArmyState): number {
  let t: number = A.margin;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (
      s.id === a.patrol.far.id ||
      a.patrol.far.wing.includes(s.id) ||
      !s.alive ||
      !s.ai ||
      (!s.def.hero && !a.push && a.squad[i] !== A.sortie)
    )
      continue;
    t = Math.max(t, travel(s, s.x, s.z));
  }
  return t;
}

function situation(a: ArmyState): number {
  if (G.dawnAt > 0 || G.finalSpawned) return PHASE.defend;
  if (G.night || a.phase === PHASE.recall || G.nextWave - G.time <= recallTime(a)) return PHASE.recall;
  return a.phase === PHASE.defend ? PHASE.dawn : PHASE.grow;
}

function idleBarracks(): number {
  let n = 0;
  for (const b of BLD)
    if (b.def.key === 'barracks' && b.f === HUMAN && b.ai && b.alive && b.done && !b.queue.length) n++;
  return n;
}

function allocate(a: ArmyState, k: 'gold' | 'wood'): void {
  const d = playerDeputy();
  const keep = DEPUTY.keeps[d.keep][k];
  const funds = wallet(HUMAN)[k];
  const split = QUOTAS[d.style][a.phase];
  // As at L3, the general floor and hero purse overlap. Only the hero may draw on its private reserve.
  const revive = G.hero.summoned && !heroUnit() ? HERO.revive[k] : 0;
  const reserve = k === 'gold' ? Math.max(d.reserve, revive) : revive;
  a.hero[k] = Math.min(funds, Math.max(reserve, G.hero.summoned ? Math.floor(funds * split[1]) : 0));
  const rest = Math.max(0, funds - Math.max(keep, a.hero[k]));
  a.recruit[k] = Math.floor(rest * split[0]);
  // Earmark one hire per open training queue out of the unreserved funds.
  // A mature enemy economy requires wood and gold for rebuilding outside the expansion window.
  const siege =
    G.diff >= HORDE.fullFrom && G.wave >= (G.diff === HORDE.fullFrom ? A.nightmareDefenseWave : A.nestDefenseWave);
  if (G.wave > 0 && (!siege || a.phase === PHASE.grow) && k === 'gold') {
    const cost = UDEF.ranger.gold;
    const hires = Math.min(idleBarracks(), Math.floor(rest / cost));
    a.recruit[k] = Math.max(a.recruit[k], cost * hires);
  }
  if (!G.night && idleBarracks() && canFieldRifle(UDEF.sniper.pop))
    a.recruit[k] = Math.max(a.recruit[k], Math.min(rest, UDEF.sniper[k]));
  a.city[k] = rest - a.recruit[k];
}

export function commandArmy(a: ArmyState): void {
  const phase = situation(a);
  a.front = survey(HUMAN, a.sides, phase === PHASE.defend ? playerDeputy().sides : 0);
  a.breach = -1;
  for (let i = 0; i < a.sides.length; i++) {
    const s = a.sides[i];
    if (s.distance <= A.breach ** 2 && (a.breach < 0 || s.threat > a.sides[a.breach].threat)) a.breach = i;
  }
  if (a.breach >= 0) a.front = a.breach;
  if (a.phase !== phase) EV.emit(E.situation, 0, 0, 0, phase, a.front);
  a.phase = phase;
  a.thinks++;
  allocate(a, 'gold');
  allocate(a, 'wood');
}
