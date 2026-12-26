// Armour and allied wards have resolved. A surviving unit may gain a shield for the NEXT hit, never undo this one.
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { rankSync } from './soldier-rank.ts';
import { activeUntil, battleOf, troopShield } from './troop-state.ts';
import { reflectBlow, troopEvent } from './troop-trigger.ts';
import type { Soldier } from './units.ts';

export function engageTroop(s: Soldier): void {
  const b = s.def.boost;
  if (!b?.growthHold) return;
  const state = battleOf(s);
  if (!activeUntil(state.until)) {
    state.next = G.time + (b.growthPeriod ?? 0);
    if (state.stacks) {
      state.stacks = 0;
      rankSync(s);
    }
  }
  state.until = G.time + b.growthHold;
}

/** Growth changes a cached rank row only on reaching another stack or falling out of combat. */
export function growthStep(s: Soldier): void {
  const data = s.def.boost;
  const state = s.battle;
  if (!state?.until || !data?.growthLimit) return;
  if (!activeUntil(state.until)) {
    state.next = state.until = 0;
    if (!state.stacks) return;
    state.stacks = 0;
  } else {
    if (activeUntil(state.next) || state.stacks >= data.growthLimit) return;
    const period = data.growthPeriod ?? 1;
    const gain = 1 + Math.floor((G.time + 1e-8 - state.next) / period);
    state.stacks = Math.min(state.stacks + gain, data.growthLimit);
    state.next += gain * period;
  }
  rankSync(s);
}

function blockHit(s: Soldier, i: number, exact: boolean): boolean {
  const odds = s.def.boost?.block;
  return i >= 0 && !exact && !!odds && (odds === 1 || SR.units() < odds);
}

export function troopWound(s: Soldier, dmg: number, i: number, exact: boolean): void {
  if (!s.def.boost && !s.battle) {
    s.hp -= dmg;
    return;
  }
  if (dmg <= 0) return;
  engageTroop(s);
  const b = s.def.boost;
  const blocked = blockHit(s, i, exact);
  const loss = exact ? dmg : dmg * (1 - (b?.reduction ?? 0)) * (blocked ? 1 - (b?.blockCut ?? 0) : 1);
  absorb(s, loss, i, blocked);
}

function absorb(s: Soldier, incoming: number, i: number, blocked: boolean): void {
  let loss = incoming;
  const shield = troopShield(s);
  const broken = shield > 0 && loss >= shield;
  if (shield && s.battle) {
    s.battle.shield = Math.max(0, shield - loss);
    loss = Math.max(0, loss - shield);
  }
  const before = s.hp;
  if (loss >= before) {
    troopEvent(s, 'fatal', i);
    if (s.battle && activeUntil(s.battle.immuneEnd)) loss = Math.max(0, before - 1);
  }
  s.hp -= loss;
  if (blocked) troopEvent(s, 'block', i);
  if (broken) troopEvent(s, 'break', i);
  if (loss <= 0) return;
  reflectBlow(s, i, Math.min(loss, before));
  if (s.hp <= 0) {
    troopEvent(s, 'death', i);
    return;
  }
  troopEvent(s, 'hurt', i);
  troopEvent(s, 'low', i, before);
}
