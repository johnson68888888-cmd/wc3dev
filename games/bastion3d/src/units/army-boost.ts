// Apply a resolved kind bonus inside the simulation. A player order must select content, never send raw stats.
import { BLD } from '../buildings/buildings.ts';
import { TROOP_LIMIT } from '../data/army-rules.ts';
import { BOOST_KINDS, type BoostKind, type BoostSource, type UnitBoost } from '../data/unit-boost.ts';
import { UDEF } from '../data/units.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { resolveBoost } from './resolve-boost.ts';
import { boostedHp, rankOf, rankSync, veteranDef } from './soldier-rank.ts';
import type { TroopState } from './troop-state.ts';
import { SOL, type Soldier, UNIT_KEYS } from './units.ts';

function adjustBattle(battle: TroopState, max: number, growth: number): void {
  battle.shield = Math.min(battle.shield, max * TROOP_LIMIT.shield);
  battle.stacks = Math.min(battle.stacks, growth);
  if (!growth) battle.next = battle.until = 0;
}

function syncVariant(s: Soldier): void {
  rankSync(s);
  if (s.battle) adjustBattle(s.battle, s.def.hp, s.def.boost?.growthLimit ?? 0);
}

/** Research grants the extra health. Replacing a reversible boost instead preserves the injured share. */
export function refreshSoldiers(kind?: BoostKind): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive || s.def.hero || s.def.summon) continue;
    if (kind && (s.f !== HUMAN || s.def.key !== kind)) continue;
    const oldMax = s.def.hp;
    syncVariant(s);
    if (s.def.hp === oldMax) continue;
    if (kind) s.hp = (s.hp / oldMax) * s.def.hp;
    else s.hp += Math.max(0, s.def.hp - oldMax);
  }
}

/** Replace the whole bonus at once. Future recruits read the same entry. Timers and orders stay on the soldier. */
export function setUnitBoost(kind: BoostKind, input?: UnitBoost | readonly BoostSource[]): void {
  if (!BOOST_KINDS.includes(kind)) throw new Error('Invalid boost target');
  const next = resolveBoost(input, !!UDEF[kind].melee);
  const old = G.unitBoosts[kind];
  const table = { ...G.unitBoosts };
  if (next) table[kind] = next;
  else delete table[kind];
  G.unitBoosts = table;
  refreshSoldiers(kind);
  if (old?.hp !== next?.hp || old?.flatHp !== next?.flatHp) refreshGarrisons(kind, old, next);
}

function refreshGarrisons(kind: BoostKind, old?: UnitBoost, next?: UnitBoost): void {
  const slot = UNIT_KEYS.indexOf(kind);
  for (const b of BLD) {
    if (!b.alive || b.f !== HUMAN) continue;
    for (let i = 0; i < b.garN; i++) {
      if (b.garU[i] !== slot) continue;
      const d = veteranDef(UDEF[kind], rankOf(b.garKills[i] as number));
      const max = boostedHp(d, next);
      b.garHp[i] = ((b.garHp[i] as number) / boostedHp(d, old)) * max;
      const state = b.garCrew?.[i]?.battle;
      if (state) adjustBattle(state, max, 0);
    }
  }
}
