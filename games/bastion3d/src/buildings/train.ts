// Training at the barracks and the altar: queue rules and costs, the one-hero rule (any kind until the first summon,
// then only that kind's revival), units walking to the rally point.

import { setOrder } from '@wc3dev/rts/sim';
import { furnaceState } from '../caldera/state.ts';
import { ARCANE_LORD } from '../data/arcane-wild.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import type { Cost } from '../data/buildings.ts';
import { CALDERA } from '../data/caldera.ts';
import { UNIT_CAP } from '../data/court-hires.ts';
import { EMPRESS } from '../data/court-wild.ts';
import { HERO } from '../data/hero.ts';
import { isGiant, STAG } from '../data/lords.ts';
import { hiredAs } from '../data/sky-hires.ts';
import { SKY_EMPEROR } from '../data/sky-wild.ts';
import { UDEF, type UnitDef, type UnitKey } from '../data/units.ts';
import { heroSpawned, heroUnit } from '../heroes/hero.ts';
import { IN, runGain } from '../meta/run-stats.ts';
import { E, EV } from '../sim/events.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import { canPay, pay } from '../sim/wallet.ts';
import { stagState } from '../thornwood/stag-state.ts';
import { popUsed, SOL, type Soldier, UNIT_KEYS, uGo, uSpawn } from '../units/units.ts';
import { BLD, type Building } from './buildings.ts';
import { contracts } from './contracts.ts';
import { researchAt } from './research-state.ts';
import { reqMissing } from './tech.ts';

/** The hero was summoned and is dead now: the altar revives it. */
const heroFallen = (): boolean => G.hero.summoned && !heroUnit();

/** True only for the hero kind already summoned that is currently dead (never other unchosen hero kinds). */
export const heroRevives = (def: UnitDef): boolean => !!def.hero && heroFallen() && def.key === heroKindDef().unit;

/** The first hero is free. Revival charges and refunds use the same fixed price. */
export function trainCost(def: UnitDef): Cost {
  return heroRevives(def) ? HERO.revive : def;
}

/** The hero is alive or on its way out of an altar, or `def` is another kind than the one summoned. */
export function heroTaken(def: UnitDef): boolean {
  if (G.hero.summoned && def.key !== heroKindDef().unit) return true;
  return !!heroUnit() || BLD.some((b) => b.alive && b.queue.some((k) => UDEF[k].hero));
}

/** One living or queued unit per pact kind, even after rebuilding the altar; UNIT_CAP of the court's great beasts. */
export function pactLimit(key: UnitKey): string {
  const cap = UNIT_CAP[key] ?? (isGiant(key) ? 1 : 0);
  if (!cap) return '';
  let n = 0;
  for (const s of SOL) n += Number(s.alive && hiredAs(s.def.key) === key);
  for (const b of BLD) if (b.alive) for (const k of b.queue) n += Number(k === key);
  if (n < cap) return '';
  return cap > 1 ? why('unitCap', UDEF[key].name, cap) : why('uniqueGiant', UDEF[key].name);
}
export function trainingList(b: Building): readonly UnitKey[] {
  const key = b.def.key;
  if (key === 'mercenaryCamp' || key === 'lordAltar') return contracts(b.f, key);
  return b.def.trains ?? [];
}

/** What b's card offers: once a hero is summoned the altar only offers that hero (never unchosen kinds as revivals). */
export function offeredTrains(b: Building): readonly UnitKey[] {
  return trainingList(b).filter((k) => !UDEF[k].hero || !G.hero.summoned || k === heroKindDef().unit);
}
/** Missing contracts leave a gap so capturing another post never moves a hotkey. */
export function keyedTrains(b: Building): readonly (UnitKey | undefined)[] {
  const list = offeredTrains(b);
  if (b.def.key !== 'mercenaryCamp' && b.def.key !== 'lordAltar') return list;
  return (b.def.trains ?? []).map((k) => (list.includes(k) ? k : undefined));
}

/** Why building b can't train a `key` unit now, or ''. */
export function trainCheck(b: Building | undefined, key: string): string {
  const def: UnitDef | undefined = UDEF[key as UnitKey];
  if (!def || !b?.alive || !b.done || !trainingList(b).includes(def.key)) return why('cantTrain');
  if (key === 'mortar' && !BLD.some((k) => k.f === b.f && k.alive && k.done && k.def.key === 'cc' && k.lv >= 2))
    return why('needKeep');
  const limit = pactLimit(def.key);
  if (limit) return limit;
  if (researchAt(b.id)) return why('techBusy');
  const need = reqMissing(b.f, def);
  if (need) return need;
  if (b.queue.length >= BLD_RULES.queue) return why('queueFull');
  if (def.hero && heroTaken(def)) return why('heroOne');
  const c = trainCost(def);
  if (!canPay(b.f, c)) return why('noRes');
  if (popUsed(b.f) + def.pop > G.popCap[b.f]) return why('popCap');
  return '';
}

export function trainApply(b: Building, key: UnitKey): void {
  const c = trainCost(UDEF[key]);
  pay(b.f, c);
  b.queue.push(key);
  EV.emit(E.trainingQueue, b.x, 0, b.z, 1, b.id);
}

/** Why queue entry `index` of b can't be cancelled, or ''. */
export function trainCancelCheck(b: Building | undefined, index: number): string {
  return b?.alive && Number.isInteger(index) && index >= 0 && index < b.queue.length ? '' : why('cantCancel');
}

/** Removes queue entry `index`, refunds its full cost (a revival at its revival price); the head restarts the clock. */
export function trainCancel(b: Building, index: number): void {
  const c = trainCost(UDEF[b.queue[index]]);
  pay(b.f, c, -1);
  runGain(IN.refund, c.gold, c.wood);
  b.queue.splice(index, 1);
  EV.emit(E.trainingQueue, b.x, 0, b.z, 0, b.id);
  if (index === 0) b.qt = 0;
}

/** Seconds until queue entry `index` of b comes out, at the game's build speed. */
export function queueLeft(b: Building, index: number): number {
  let t = -b.qt;
  for (let i = 0; i <= index; i++) t += UDEF[b.queue[i]].bt;
  return t / G.rules.buildSpeed;
}

const target: [number, number] = [0, 0];

/**
 * Where new units of `b` go: the followed soldier's live position (a shared scratch, read it before the next call),
 * else the stored point (it died); null: none set.
 */
export function rallyTarget(b: Building): readonly [number, number] | null {
  if (b.rallyUnit !== null) {
    for (let i = 0; i < SOL.length; i++) {
      const s = SOL[i] as Soldier;
      if (s.id !== b.rallyUnit) continue;
      if (!s.alive) break;
      target[0] = s.x;
      target[1] = s.z;
      return target;
    }
  }
  return b.rally;
}

/** The head of each queue comes out when done and walks to the rally point. */
export function trainStep(dt: number): void {
  for (const b of BLD) {
    if (!b.alive || !b.done || !b.queue.length) continue;
    const def = UDEF[b.queue[0]];
    b.qt += dt * G.rules.buildSpeed;
    if (b.qt < def.bt) continue;
    b.queue.shift();
    b.qt = b.queue.length ? b.qt - def.bt : 0; // the next unit keeps the step overshoot
    const front = b.z + (b.def.depth ?? b.def.w) / 2;
    const revival = Number(heroRevives(def));
    const s = uSpawn(def.key, b.x, front + BLD_RULES.doorOut, b.f);
    if (def.hero) heroSpawned(s);
    bindPact(s);
    const t = rallyTarget(b);
    const rx = t ? t[0] : exitLane(s, b);
    const rz = t ? t[1] : front + BLD_RULES.rallyAhead + SR.units() * BLD_RULES.rallyDepth;
    setOrder(s.order, 'attack', rx, rz, s.x, s.z);
    uGo(s);
    EV.emit(E.trained, s.x, 0, s.z, revival, UNIT_KEYS.indexOf(def.key));
  }
}

function exitLane(s: Soldier, b: Building): number {
  if (
    s.def.key === CALDERA ||
    s.def.key === STAG ||
    s.def.key === EMPRESS ||
    s.def.key === SKY_EMPEROR ||
    s.def.key === ARCANE_LORD
  )
    return b.x + 2.2;
  if (isGiant(s.def.key)) return b.x - 2.2;
  return b.x + (SR.units() - 0.5) * BLD_RULES.rallySpread;
}
function bindPact(s: Soldier): void {
  if (s.def.key === STAG && G.stag) {
    const c = stagState(G.stag.camp, G.stag.wild, s.f);
    c.ally = s.id;
    c.slot = s.slot;
    c.x = s.x;
    c.z = s.z;
    G.stag = c;
  }
  if (s.def.key !== CALDERA || !G.furnace) return;
  const c = furnaceState(G.furnace.camp, G.furnace.wild);
  c.ally = s.id;
  c.slot = s.slot;
  G.furnace = c;
}
