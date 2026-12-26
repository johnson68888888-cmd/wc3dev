// Apply a resolved kind bonus inside the simulation. A player order must select content, never send raw stats.
import { BLD } from '../buildings/buildings.ts';
import { BOOST_KINDS, type BoostKind, type UnitBoost } from '../data/unit-boost.ts';
import { UDEF } from '../data/units.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { boostedHp, rankOf, rankSync, veteranDef } from './soldier-rank.ts';
import { SOL, UNIT_KEYS } from './units.ts';

/** Research grants the extra health. Replacing a reversible boost instead preserves the injured share. */
export function refreshSoldiers(kind?: BoostKind): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive || s.def.hero || s.def.summon) continue;
    if (kind && (s.f !== HUMAN || s.def.key !== kind)) continue;
    const oldMax = s.def.hp;
    rankSync(s);
    if (s.def.hp === oldMax) continue;
    if (kind) s.hp = (s.hp / oldMax) * s.def.hp;
    else s.hp += Math.max(0, s.def.hp - oldMax);
  }
}

/** Replace the whole bonus at once. Future recruits read the same entry. Timers and orders stay on the soldier. */
export function setUnitBoost(kind: BoostKind, next?: UnitBoost): void {
  if (!BOOST_KINDS.includes(kind) || (next?.size && !UDEF[kind].melee)) throw new Error('Invalid boost target');
  if (!!next?.auraHaste !== !!next?.auraRadius) throw new Error('A unit aura needs both strength and radius');
  const values = Object.values(next ?? {});
  if (values.some((v) => !Number.isFinite(v) || v < 0)) throw new Error('Invalid unit bonus');
  const old = G.unitBoosts[kind];
  const table = { ...G.unitBoosts };
  if (next && values.some((v) => v > 0)) table[kind] = Object.freeze({ ...next });
  else delete table[kind];
  G.unitBoosts = table;
  refreshSoldiers(kind);
  if (old?.hp !== next?.hp) refreshGarrisons(kind, old, next);
}

function refreshGarrisons(kind: BoostKind, old?: UnitBoost, next?: UnitBoost): void {
  const slot = UNIT_KEYS.indexOf(kind);
  for (const b of BLD) {
    if (!b.alive || b.f !== HUMAN) continue;
    for (let i = 0; i < b.garN; i++) {
      if (b.garU[i] !== slot) continue;
      const d = veteranDef(UDEF[kind], rankOf(b.garKills[i] as number));
      b.garHp[i] = ((b.garHp[i] as number) / boostedHp(d, old)) * boostedHp(d, next);
    }
  }
}
