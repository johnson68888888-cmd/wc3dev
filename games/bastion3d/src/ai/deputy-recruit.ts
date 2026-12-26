// Deputy recruiting at an idle barracks: L3 within its standing soldiers, L4 from the recruiting purse.

import { BLD, type Building } from '../buildings/buildings.ts';
import { researchAt } from '../buildings/research-state.ts';
import { reqMissing } from '../buildings/tech.ts';
import { DEPUTY_STYLE } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import type { Cost } from '../data/buildings.ts';
import { RECON } from '../data/recon.ts';
import { STORAGE as S } from '../data/storage.ts';
import { UDEF, type UnitKey } from '../data/units.ts';
import { heroUnit } from '../heroes/hero.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { fullness } from '../sim/storage.ts';
import { SOL } from '../units/units.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { underArmed } from './forecast.ts';
import { horde } from './horde-state.ts';
import { issue } from './issue.ts';
import { OWN } from './own-view.ts';
import { touchedId } from './touch.ts';

/** Under deputy control and free: built, not training, researching or taken over by the player. */
export const available = (b: Building): boolean =>
  b.ai && b.alive && b.done && !b.queue.length && !researchAt(b.id) && !touchedId(HUMAN, b.id);

/** Soldiers on hand: in the field, garrisoned or in training (heroes and summons aside). */
function soldiers(): number {
  let n = 0;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (s.alive && s.f === HUMAN && !s.def.hero && !s.def.summon) n++;
  }
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.alive && b.f === HUMAN) n += b.garN + (b.def.key === 'barracks' ? b.queue.length : 0);
  }
  return n;
}

/** The city's share has piled up past what it can buy. */
export function rich(): boolean {
  const a = playerDeputy().army;
  return (
    !!a &&
    (a.city.gold >= ARMY.rich.gold ||
      (G.wave >= 3 && a.city.gold >= UDEF.ranger.gold && fullness(HUMAN, 'gold') >= S.invest))
  );
}

/** The city's share holds wood it cannot turn into anything while gold is short. */
export function woodGlut(): boolean {
  const c = playerDeputy().army?.city;
  return !!c && c.wood >= ARMY.glut.wood && c.wood >= ARMY.glut.ratio * c.gold;
}

/** A cap that grows by its ARMY.rich step while the city is rich; houses also grow while wood piles up. */
export const grown = (base: number, key: 'houses' | 'towers' | 'saws' | 'pop' | 'walls'): number =>
  base + (rich() ? ARMY.rich[key] : 0) + (key === 'houses' && woodGlut() ? ARMY.glut.houses : 0);

/** The recruiting purse, or undefined (the city's share) when it is short and the army thin or outgunned by the
 *  next wave: a slice of a small purse never reaches one soldier's price. */
function payer(budget: Cost, u: Cost): Cost | undefined {
  if (budget.gold >= u.gold && budget.wood >= u.wood) return budget;
  if (u === UDEF.sniper) return undefined;
  return soldiers() < ARMY.floor + ARMY.floorPerWave * G.wave || underArmed() || rich() ? undefined : budget;
}

const enough = (funds: Cost | undefined, u: Cost, gold: number, wood: number): boolean =>
  funds ? funds.gold >= u.gold && funds.wood >= u.wood : gold >= u.gold && wood >= u.wood;
function roomFor(room: number, reserve: number, pop: number, cap: number, full: boolean): boolean {
  const used = G.popCap[HUMAN] - room;
  return room >= pop + reserve && (full ? used + pop <= cap : used < cap);
}
function preferred(budget: Cost | undefined, unit: (typeof DEPUTY_STYLE)[keyof typeof DEPUTY_STYLE]['recruit']) {
  return budget && budget.wood < UDEF[unit].wood ? 'ranger' : unit;
}

const heroReserve = () =>
  (heroPilot().on || (playerDeputy().level === 3 && !G.hero.summoned)) && !heroUnit() ? UDEF.hero.pop : 0;
const idle = (b: Building) => b.def.key === 'barracks' && available(b);

/** Buy a small sortie detachment only once the keep is finished. */
function fieldMortars(): number {
  let n = 0;
  for (const s of SOL) if (s.alive && s.f === HUMAN && s.def.key === 'mortar') n++;
  return n;
}
function buyMortar(budget: Cost | undefined, gold: number, wood: number, room: number): boolean {
  return room >= UDEF.mortar.pop && enough(budget, UDEF.mortar, gold, wood) && wantsMortar();
}
const usesArtillery = () => playerDeputy().style === 'army' || G.diff >= 2.2;
const crews = () => (playerDeputy().style === 'army' ? 3 : 2) + (extraFighters() ? S.mortars : 0);
function wantsMortar(): boolean {
  if (!usesArtillery()) return false;
  let ready = false;
  let n = 0;
  for (const b of BLD) {
    if (!b.alive || b.f !== HUMAN) continue;
    if (b.done && b.def.key === 'cc' && b.lv >= 2) ready = true;
    for (const key of b.queue) if (key === 'mortar') n++;
  }
  return ready && n + fieldMortars() < crews();
}
const extraFighters = () => (rich() && fullness(HUMAN, 'gold') >= S.invest ? S.fighters : 0);
/** L3 places a single order. L4 spends its purse across idle barracks, with emergency city funding as before. */
export function recruit(): boolean {
  const d = playerDeputy();
  const budget = d.army?.recruit;
  const style = DEPUTY_STYLE[d.style];
  let queued = false;
  let room = OWN.popFree;
  let gold = OWN.gold;
  let wood = OWN.wood;
  const reserve = heroReserve();
  const cap = budget ? grown(ARMY.population[d.style], 'pop') + extraFighters() : style.soldiers;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!idle(b)) continue;
    const unit = selectRecruit(budget, gold, wood, room - reserve, style.recruit);
    const u = UDEF[unit];
    if (!roomFor(room, reserve, u.pop, cap, !!budget)) break;
    const purse = budget && payer(budget, u);
    if (!enough(purse, u, gold, wood)) break;
    if (issue({ t: 'train', id: b.id, unit, f: HUMAN }, purse)) continue;
    queued = true;
    if (!budget) break;
    if (!purse) {
      gold -= u.gold;
      wood -= u.wood;
    }
    room -= u.pop;
  }
  return queued;
}

/** The kind the company is short of, once it can be paid and has its building. */
function supporter(budget: Cost | undefined, gold: number, wood: number, room: number) {
  if (!budget) return undefined;
  const own = (k: UnitKey) => SOL.filter((s) => s.alive && s.f === HUMAN && s.def.key === k).length;
  const spare = own('ranger') + own('sniper') + own('priest') - ARMY.company.shooters;
  return ARMY.company.per.find(([k, per]) => {
    const u = UDEF[k];
    const payable = room >= u.pop && enough(payer(budget, u), u, gold, wood);
    return own(k) * per < spare && payable && !reqMissing(HUMAN, u);
  })?.[0];
}
function selectRecruit(
  budget: Cost | undefined,
  gold: number,
  wood: number,
  room: number,
  kind: Parameters<typeof preferred>[1],
) {
  if (budget && canFieldRifle(room)) {
    const ready = enough(payer(budget, UDEF.sniper), UDEF.sniper, gold, wood);
    if (ready || (!G.night && soldiers() >= ARMY.floor && wood >= UDEF.sniper.wood)) return 'sniper';
  }
  if (buyMortar(budget, gold, wood, room)) return 'mortar';
  const aide = G.wave ? supporter(budget, gold, wood, room) : undefined;
  if (aide) return aide;
  const base = preferred(budget, kind);
  const done = horde()?.mutations;
  if (!done?.includes('hide') || base !== 'ranger') return base;
  const counter = done.includes('fireproof') || done.includes('coldbone') ? 'guardsman' : 'firebearer';
  const u = UDEF[counter];
  return room >= u.pop && enough(budget, u, gold, wood) ? counter : base;
}

export function canFieldRifle(room: number): boolean {
  if (room < UDEF.sniper.pop || !G.wave || !(G.furnace || G.stag)) return false;
  let n = 0;
  let troops = 0;
  for (const s of SOL) {
    if (!s.alive || s.f !== HUMAN || s.def.hero) continue;
    if (s.def.key === 'sniper') n++;
    troops++;
  }
  for (const b of BLD) if (b.alive && b.f === HUMAN && b.queue.includes('sniper')) n++;
  return (
    n < RECON.rifles &&
    troops >= RECON.huntMin + n &&
    BLD.some((b) => b.alive && b.f === HUMAN && b.done && b.def.key === 'tower')
  );
}
