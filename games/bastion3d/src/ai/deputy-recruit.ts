// Deputy recruiting at an idle barracks: L3 within its standing soldiers, L4 from the recruiting purse.
import { BLD, type Building } from '../buildings/buildings.ts';
import { researchAt } from '../buildings/research-state.ts';
import { DEPUTY_STYLE } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import type { Cost } from '../data/buildings.ts';
import { UDEF } from '../data/units.ts';
import { heroUnit } from '../heroes/hero.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { underArmed } from './forecast.ts';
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
  return (playerDeputy().army?.city.gold ?? 0) >= ARMY.rich.gold;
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
  return soldiers() < ARMY.floor + ARMY.floorPerWave * G.wave || underArmed() || rich() ? undefined : budget;
}

/** Queues one soldier at an idle barracks: L3 up to the style's standing soldiers, L4 from the recruiting purse. */
export function recruit(): boolean {
  const d = playerDeputy();
  const budget = d.army?.recruit;
  const style = DEPUTY_STYLE[d.style];
  const unit = budget && budget.wood < UDEF[style.recruit].wood ? 'ranger' : style.recruit;
  const u = UDEF[unit];
  const used = G.popCap[HUMAN] - OWN.popFree;
  const cap = grown(ARMY.population[d.style], 'pop');
  if (budget ? used + u.pop > cap : used >= style.soldiers) return false;
  // Leave room for the hero the pilot is about to summon or revive.
  const room = heroPilot().on && !heroUnit() ? UDEF.hero.pop : 0;
  const purse = budget && payer(budget, u);
  const funds = purse ?? OWN;
  if (OWN.popFree < u.pop + room || funds.gold < u.gold || funds.wood < u.wood) return false;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.def.key === 'barracks' && available(b) && !issue({ t: 'train', id: b.id, unit, f: HUMAN }, purse))
      return true;
  }
  return false;
}
