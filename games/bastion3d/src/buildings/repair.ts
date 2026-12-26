// Repairs: cost from what was invested and the missing hp, wall runs repaired together, repair over time.

import { takeControl } from '../ai/control-state.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type Cost } from '../data/buildings.ts';
import { REPAIR_BASE, UPG } from '../data/upgrades.ts';
import { costText } from '../sim/cost-text.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { canPay, pay } from '../sim/wallet.ts';
import { wallHpChanged } from '../world/grid.ts';
import type { Building } from './buildings.ts';
import { BLD } from './buildings.ts';
import { wallRun } from './upgrade.ts';

/** Build plus upgrade cost of b at its level. */
export function investedCost(b: Building, out: Cost = { gold: 0, wood: 0 }): Cost {
  invested(b);
  out.gold = SCR.gold;
  out.wood = SCR.wood;
  return out;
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
  let miss = 1 - b.hp / b.mhp;
  if (b.def.key === 'gate') {
    miss = (b.mhp - b.hp) / BDEF.swall.hp;
    SCR.gold = BDEF.swall.gold;
    SCR.wood = BDEF.swall.wood;
  } else invested(b);
  const gold = Math.ceil(SCR.gold * BLD_RULES.repairCost * miss);
  const wood = Math.ceil(SCR.wood * BLD_RULES.repairCost * miss);
  SCR.gold = gold;
  SCR.wood = gold + wood ? wood : 1;
}

/** Cost to bring b back to full: part of the invested cost, scaled by missing hp; null if b needs no repair. */
export function repairCost(b: Building | undefined, out?: Cost): Cost | null {
  if (!b || !needsRepair(b)) return null;
  priceInto(b);
  if (!out) return { gold: SCR.gold, wood: SCR.wood };
  out.gold = SCR.gold;
  out.wood = SCR.wood;
  return out;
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
    if (c && canPay(b.f, c)) return '';
  }
  if (!list.some(needsRepair)) return why('cantRepair');
  return why('repairShort', costText(repairQuote(list), true));
}

/** Repair command (after repairCheck): pays and starts repairs, most damaged first, as far as the money goes. */
export function repairApply(list: readonly Building[], all = false): void {
  const sorted = [...list].sort((a, b) => a.hp / a.mhp - b.hp / b.mhp);
  let n = 0;
  let first: Building | undefined;
  for (const b of sorted) {
    const c = repairCost(b);
    if (!c || !canPay(b.f, c)) continue;
    pay(b.f, c);
    first ??= b;
    b.rep = b.mhp - b.hp;
    takeControl(b, all);
    n++;
  }
  EV.emit(E.repairsStarted, first?.x ?? 0, 0, first?.z ?? 0, n, list.length);
}

/** b was hit within the last repairHitT s: repairs run slower. */
export const repairSlowed = (b: Building): boolean => G.time - b.hitT < BLD_RULES.repairHitT;

/** Hp per s building b's repair restores now: full repair takes max(repairMinT, build time) s; slower when hit. */
export const repairRate = (b: Building): number =>
  (b.mhp / Math.max(BLD_RULES.repairMinT, b.def.bt)) * (repairSlowed(b) ? BLD_RULES.repairHitSpeed : 1);

/** Each step while b.rep > 0: heals at repairRate up to what is left of the repair. */
export function repairStep(b: Building, dt: number): void {
  const amt = Math.min(b.rep, repairRate(b) * dt);
  b.hp = Math.min(b.mhp, b.hp + amt);
  b.rep -= amt;
  if (b.hp >= b.mhp - 1e-3 || b.rep <= 1e-3) {
    b.hp = Math.min(b.mhp, b.hp);
    b.rep = 0;
  }
  if (b.def.wall) wallHpChanged(b.id);
}
