// Fund civilian production from the city's own quota, including during a siege.
import { BLD } from '../buildings/buildings.ts';
import { CITY as C, CITY_ECON as E } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { DISTRICT as D } from '../data/district.ts';
import { ECO_TICK } from '../data/game.ts';
import { STORAGE as S } from '../data/storage.ts';
import { UDEF } from '../data/units.ts';
import { LEDGER_SECONDS, ledgerSpan, recentFlow } from '../meta/run-stats.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { fullness } from '../sim/storage.ts';
import { projectedStock } from './city-economy.ts';
import { build, city, counts, upgrade } from './city-verbs.ts';
import { playerDeputy } from './control-state.ts';
import { bestSite } from './deputy-sites.ts';
import { issue } from './issue.ts';
import { OWN } from './own-view.ts';
import { balanceStock } from './stock-plan.ts';

function plannedGold(): number {
  const spent = Math.max(0, recentFlow('gold', 'out') - recentFlow('gold', 'refund'));
  const demand = (spent * LEDGER_SECONDS) / Math.max(ledgerSpan(), E.warmup);
  const guards = counts.barracks * UDEF.ranger.gold;
  const defense = counts.tower < C.guardTowers ? BDEF.tower.gold : BDEF.frost.gold;
  return Math.max(demand, guards + defense);
}
export function housingGoal(): number {
  const [, base, cap] = D.districts.findLast(([wave]) => G.wave >= wave) ?? D.districts[0];
  if (fullness(HUMAN, 'gold') >= S.invest && OWN.popFree >= BDEF.house.pop) return counts.house;
  const extension = G.rules.endless ? Math.max(0, G.wave - G.rules.waves) * D.estateStep : 0;
  const limit = Math.min(D.estateLimit, cap + extension);
  const income = G.income[HUMAN].gold + OWN.houseSites * BDEF.house.ig;
  const gap = plannedGold() + E.goldBuffer - wallet(HUMAN).gold - (income * LEDGER_SECONDS) / ECO_TICK;
  const extra = Math.ceil((gap * ECO_TICK) / (BDEF.house.ig * LEDGER_SECONDS));
  const buffer = projectedStock('gold') < E.goldBuffer && OWN.wood >= E.timberCeiling ? D.estateStep : 0;
  return Math.min(limit, Math.max(base, counts.house + extra, base + buffer));
}
function settle(turn: number): boolean {
  // Rotate even when the plan cursor is paused by an attack. Keep half the search slice for defenses.
  const phase = turn % C.lots.length;
  const fp = bestSite('house', C.sector * 2, phase) ?? bestSite('house', C.sector, turn, true);
  return !!fp && !issue({ t: 'build', f: HUMAN, key: 'house', x: fp.cx, z: fp.cz });
}
function restoreTimber(): boolean {
  if (!counts.saw) return build('saw', C.sector);
  if (city.buildingMill || counts.saw >= D.millLimit || !OWN.gold || !counts.tower) return false;
  if (OWN.wood >= E.woodBuffer || projectedStock('wood') >= E.woodBuffer) return false;
  if (counts.saw >= C.saws && upgrade('saw', true)) return true;
  return build('saw', C.sector);
}
/** Homes the last raids tore down and the city still wants back. */
function razedHomes(missing: number): number {
  let n = 0;
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive && b.f === HUMAN && b.def.key === 'house' && G.time - b.hitT < D.raidMemory) n++;
  }
  return Math.min(missing, n);
}
/** Without a tower only the first homes go up. */
const crewsBusy = (razed: number): boolean =>
  OWN.houseSites >= D.builders + razed || (!counts.tower && counts.house >= C.starterHouses);
export function investDistrict(): boolean {
  const a = playerDeputy().army;
  if (!a || counts.barracks + counts.tower === 0 || ledgerSpan() < E.warmup) return false;
  const tick = G.factions[HUMAN].mem.thinks;
  const missing = Math.max(0, housingGoal() - counts.house);
  const razed = razedHomes(missing);
  // A razed quarter is rebuilt every think with a crew per home, and gold may buy its timber sooner.
  const pulse = razed >= D.razed ? 1 : D.housingPulse;
  if (tick % pulse) return false;
  balanceStock(pulse === 1);
  if (restoreTimber()) return true;
  const reserve = city.wave || city.attacked ? D.rebuildBuffer : C.wallBuffer;
  if (OWN.wood < BDEF.house.wood + reserve || crewsBusy(razed)) return false;
  return (missing > 0 && settle(Math.floor(tick / pulse))) || refit();
}
function refit(): boolean {
  if (OWN.houseSites || OWN.wood < E.woodBuffer) return false;
  return counts.house >= C.houses && counts.tower >= C.firstTowers && upgrade('house');
}
