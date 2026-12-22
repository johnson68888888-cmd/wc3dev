// Rolling needs for civilian construction. Price future purchases from stable income only.

import { CITY, CITY_ECON as E } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { LEDGER_SECONDS, ledgerSpan, recentFlow } from '../meta/run-stats.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { expansionStock } from './castle-plots.ts';
import { build, city, counts, upgrade } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { OWN } from './own-view.ts';

/** Camp loot is already in the wallet, and cancelled orders should not drive the next investment. */
export function projectedStock(k: 'gold' | 'wood'): number {
  const span = ledgerSpan();
  const spend = Math.max(0, recentFlow(k, 'out') - recentFlow(k, 'refund'));
  const perSecond = spend / Math.max(E.warmup, span);
  return wallet(HUMAN)[k] + E.horizon * (G.income[HUMAN][k] / ECO_TICK - perSecond);
}

export function needsTimber(): boolean {
  const stock = wallet(HUMAN).wood;
  const sufficient = G.income[HUMAN].wood >= CITY.sawYield * CITY.saws;
  if (sufficient && (ledgerSpan() < LEDGER_SECONDS || wallet(HUMAN).gold < BDEF.tower.gold + BDEF.saw.gold))
    return false;
  if (stock >= E.timberCeiling) return false;
  return (
    projectedStock('wood') < E.woodBuffer || (stock < E.woodBuffer && G.income[HUMAN].wood < CITY.saws * CITY.sawYield)
  );
}

// Houses pay gold as well as providing beds. Try all four quadrants before expanding past the curtain.
export function settleBlock(): boolean {
  const d = playerDeputy();
  if (!G.wave || !d.army || !counts.barracks || counts.tower < CITY.firstTowers || city.wave || OWN.houseSites)
    return false;
  if (counts.house >= CITY.housingTarget || OWN.wood < BDEF.house.wood + expansionStock()) return false;
  if (d.cursor % CITY.housingCycle !== 0 && OWN.popFree >= BDEF.house.pop) return false;
  if (counts.house >= CITY.houses && upgrade('house')) return true;
  return build('house', CITY.sector * 2, true);
}
function investGold(): boolean {
  if (OWN.houseSites || counts.house >= E.maxHouses || OWN.wood < BDEF.house.wood + E.woodBuffer) return false;
  const surplus = projectedStock('wood') - BDEF.house.wood;
  if (surplus < E.woodBuffer) return false;
  const scarce = projectedStock('gold') < E.goldBuffer;
  const blocked = wallet(HUMAN).gold < E.goldBuffer && surplus >= E.timberCeiling;
  return (scarce || blocked) && build('house', CITY.sector * 2);
}

export function balanceCity(): boolean {
  if (ledgerSpan() < E.warmup || city.wave || city.attacked || !counts.tower) return false;
  if (city.prepare && counts.tower < CITY.firstTowers) return false;
  if (!needsTimber()) return investGold();
  if (city.buildingMill || OWN.gold < BDEF.saw.gold) return false;
  if (counts.saw >= CITY.saws && upgrade('saw')) return true;
  return counts.saw < CITY.saws + E.millStep && build('saw', CITY.sector * 2);
}
