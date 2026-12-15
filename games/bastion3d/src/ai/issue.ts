// Runs a brain's command through the same command table as the player, unlogged: the brain runs inside the step, so
// a replay decides the same again (a logged copy would apply twice).

import type { Cost } from '../data/buildings.ts';
import { CMD, type Cmd } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { playerDeputy } from './control-state.ts';
import { ISSUE } from './touch.ts';

/** Validates and applies `c` now; '' on success, else the reason code. */
export function issue(c: Cmd, purse?: Cost): string {
  const a = (c.f ?? HUMAN) === HUMAN ? playerDeputy().army : null;
  const money = wallet(HUMAN);
  const budget = purse ?? a?.city;
  const gold = money.gold;
  const wood = money.wood;
  ISSUE.ai = true;
  try {
    const result = CMD.exec(G, c) ?? '';
    if (a && !result && (c.t === 'order' || c.t === 'halt' || c.t === 'garrison')) a.orders++;
    if (budget && !result && (c.f ?? HUMAN) === HUMAN) {
      budget.gold -= Math.max(0, gold - money.gold);
      budget.wood -= Math.max(0, wood - money.wood);
    }
    return result;
  } finally {
    ISSUE.ai = false;
  }
}
