// The command table checks AI targets before spending anything and takes over only accepted player orders.
import { BLD, type Building } from '../buildings/buildings.ts';
import { upgradeInfo } from '../buildings/upgrade.ts';
import { heroUnit } from '../heroes/hero.ts';
import type { Cmd } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import type { SoldierId } from '../sim/ids.ts';
import { orderedSoldiers, SOL, type Soldier, soldierById, UNIT_KEYS } from '../units/units.ts';
import { heroPilot, playerDeputy, takeControl, takeTroops } from './control-state.ts';
import { ISSUE } from './touch.ts';

const HERO_ORDERS = new Set<Cmd['t']>([
  'buy',
  'sell',
  'use',
  'moveItem',
  'sortBag',
  'dropItem',
  'pickup',
  'pickArea',
  'salvage',
  'salvageBag',
  'gearUp',
  'promote',
  'reroll',
  'socket',
  'craft',
  'learn',
  'talent',
  'cast',
  'autocast',
]);

/** Called in validate for AI orders and in apply for player orders. Missing targets use the command's own refusal. */
function accept(o: Soldier | Building | undefined): boolean {
  if (!o?.alive) return true;
  if (ISSUE.ai) return o.f === HUMAN && o.ai;
  takeControl(o);
  return true;
}

function acceptOrder(ids: readonly SoldierId[], garrison = false): boolean {
  if (!ISSUE.ai && !heroPilot().on && playerDeputy().scope !== 'all') return true;
  if (!ISSUE.ai) takeTroops(orderedSoldiers(ids), garrison);
  else
    for (const id of ids) {
      const s = soldierById(id);
      if (s && !(garrison && s.def.hero) && !accept(s)) return false;
    }
  return true;
}

function acceptUpgrade(b: Building | undefined): boolean {
  if (!accept(b)) return false;
  const run = b?.def.wall && upgradeInfo(b)?.run;
  if (run) for (const w of run) if (!accept(w)) return false;
  return true;
}

export function controlTargets(c: Cmd): boolean {
  switch (c.t) {
    case 'ctl':
    case 'blueprint':
    case 'heroPilot':
    case 'deputy':
      return !ISSUE.ai;
    case 'order':
    case 'halt':
    case 'attack':
    case 'attackBuilding':
      return acceptOrder(c.ids);
    case 'garrison':
      return acceptOrder(c.ids, true) && accept(BLD[c.id]);
    // Take over only paid repairs and upgrades, where payment succeeds.
    case 'repair':
      if (ISSUE.ai) for (const id of c.ids) if (!accept(BLD[id])) return false;
      return true;
    case 'upgrade':
      return !ISSUE.ai || acceptUpgrade(BLD[c.id]);
    default:
      if ('id' in c) return accept(BLD[c.id]);
      return !HERO_ORDERS.has(c.t) || accept(heroUnit());
  }
}

/** First automatic takeover of the game. The event keeps the kind even if a soldier's slot is reused. */
export function announceTakeover(start: number): void {
  const d = playerDeputy();
  const rows = d.held;
  if (d.announced || rows.length <= start) return;
  d.announced = true;
  const first = rows[start];
  const b = first.slot < 0;
  const def = b ? BLD[first.id].def : SOL[first.slot].def;
  const id = b ? first.id : -1 - UNIT_KEYS.indexOf(SOL[first.slot].def.key);
  let mixed = false;
  for (let i = start + 1; i < rows.length; i++) {
    const r = rows[i];
    if ((r.slot < 0 ? BLD[r.id] : SOL[r.slot]).def.key !== def.key) mixed = true;
  }
  EV.emit(E.takeover, 0, +mixed, 0, rows.length - start, id);
}
