// Repairs: cost from what was invested and the missing hp, wall runs repaired together, repair over time.

import { BLD_RULES } from '../data/building-rules.ts';
import type { Cost } from '../data/buildings.ts';
import { REPAIR_BASE, UPG } from '../data/upgrades.ts';
import { costText } from '../sim/cost-text.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { wallHpChanged } from '../world/grid.ts';
import type { Building } from './buildings.ts';
import { BLD } from './buildings.ts';
import { wallRun } from './upgrade.ts';

/** Build plus upgrade cost of b at its level. */
export function investedCost(b: Building): Cost {
  invested(b);
  return { gold: SCR.gold, wood: SCR.wood };
}

const SCR = { gold: 0, wood: 0 };

/** Writes the invested cost of b into SCR (no allocation). */
function invested(b: Building): void {
  const key = b.def.key;
  const base = REPAIR_BASE[key] || b.def;
  let gold = base.gold;
  let wood = base.wood;
  const L = UPG[key] ?? [];
  for (let l = 2; l <= b.lv; l++) {
    gold += L[l - 2].gold;
    wood += L[l - 2].wood;
  }
  SCR.gold = gold;
  SCR.wood = wood;
}

/** True when b is a finished, living building, not being repaired, missing at least repairMin of its hp. */
export function needsRepair(b: Building | undefined): boolean {
  if (!b?.alive || !b.done || b.rep > 0) return false;
  return 1 - b.hp / b.mhp >= BLD_RULES.repairMin;
}

/** Repair price of b into SCR; call only when needsRepair(b). */
function priceInto(b: Building): void {
  const miss = 1 - b.hp / b.mhp;
  invested(b);
  const gold = Math.ceil(SCR.gold * BLD_RULES.repairCost * miss);
  const wood = Math.ceil(SCR.wood * BLD_RULES.repairCost * miss);
  SCR.gold = gold;
  SCR.wood = gold + wood ? wood : 1;
}

/** Cost to bring b back to full: part of the invested cost, scaled by missing hp; null if b needs no repair. */
export function repairCost(b: Building | undefined): Cost | null {
  if (!b || !needsRepair(b)) return null;
  priceInto(b);
  return { gold: SCR.gold, wood: SCR.wood };
}

/** Repair targets for one command: a wall repairs its whole connected run, anything else itself. */
export function repairTargets(b: Building): Building[] {
  if (b.def.wall) return wallRun(b, needsRepair);
  return needsRepair(b) ? [b] : [];
}

export function repairQuote(list: readonly Building[]): Cost & { n: number } {
  let gold = 0;
  let wood = 0;
  for (const b of list) {
    if (!needsRepair(b)) continue;
    priceInto(b);
    gold += SCR.gold;
    wood += SCR.wood;
  }
  return { gold, wood, n: list.length };
}

export function damagedBuildings(): Building[] {
  return BLD.filter(needsRepair);
}

/** Why none of `list` can be repaired now, or ''. */
export function repairCheck(list: readonly Building[]): string {
  if (!list.length) return why('noRepair');
  for (const b of list) {
    const c = repairCost(b);
    if (c && G.gold >= c.gold && G.wood >= c.wood) return '';
  }
  if (!list.some(needsRepair)) return why('cantRepair');
  return why('repairShort', costText(repairQuote(list), true));
}

/** Repair command (after repairCheck): pays and starts repairs, most damaged first, as far as the money goes. */
export function repairApply(list: readonly Building[]): void {
  const sorted = [...list].sort((a, b) => a.hp / a.mhp - b.hp / b.mhp);
  let n = 0;
  for (const b of sorted) {
    const c = repairCost(b);
    if (!c || G.gold < c.gold || G.wood < c.wood) continue;
    G.gold -= c.gold;
    G.wood -= c.wood;
    b.rep = b.mhp - b.hp;
    n++;
  }
  EV.emit(E.repairsStarted, 0, 0, 0, n, list.length);
}

/** Each step while b.rep > 0: full repair takes max(repairMinT, build time) s; half speed while under attack. */
export function repairStep(b: Building, dt: number): void {
  const slow = G.time - b.hitT < BLD_RULES.repairHitT ? BLD_RULES.repairHitSpeed : 1;
  const rate = (b.mhp / Math.max(BLD_RULES.repairMinT, b.def.bt)) * slow;
  const amt = Math.min(b.rep, rate * dt);
  b.hp = Math.min(b.mhp, b.hp + amt);
  b.rep -= amt;
  if (b.hp >= b.mhp - 1e-3 || b.rep <= 1e-3) {
    b.hp = Math.min(b.mhp, b.hp);
    b.rep = 0;
  }
  if (b.def.wall) wallHpChanged(b.id);
}
