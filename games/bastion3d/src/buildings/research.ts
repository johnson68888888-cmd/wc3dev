// WC3 army and fortification research (data/research.ts): weapon, armor and fort upgrades (levels 1-3).

import type { Cost } from '../data/buildings.ts';
import { TECH_DEF, TECH_KEYS, TECH_MAX, type TechKey } from '../data/research.ts';
import { bldHpMul } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { canPay, pay } from '../sim/wallet.ts';
import { rankSync } from '../units/soldier-rank.ts';
import { SOL } from '../units/units.ts';
import { wallHpChanged } from '../world/grid.ts';
import { BLD, type Building } from './buildings.ts';

/** Next level cost of tech `key`, or null when maxed. */
export function techCost(key: TechKey): Cost | null {
  const lv = G.tech[key];
  return lv < TECH_MAX ? TECH_DEF[key].cost[lv] : null;
}

/** Why tech `key` cannot be researched now, or ''. */
export function techCheck(key: string): string {
  if (!(key in TECH_DEF)) return why('noTech');
  const k = key as TechKey;
  const d = TECH_DEF[k];
  const lv = G.tech[k];
  if (lv >= TECH_MAX) return why('techMax');
  const hasBld = BLD.some((b) => b.alive && b.done && b.def.key === d.building);
  if (!hasBld) return why('needBld', d.building === 'barracks' ? '兵营' : '指挥中心');
  const c = d.cost[lv];
  return canPay(HUMAN, c) ? '' : why('noRes');
}

/** Pays for and advances tech `key` by one level, updating existing soldiers or buildings immediately. */
export function techApply(key: TechKey): void {
  const lv = G.tech[key];
  const c = TECH_DEF[key].cost[lv];
  pay(HUMAN, c);
  G.tech[key] = lv + 1;
  if (key === 'armor') syncSoldiersArmor();
  else if (key === 'fort') syncBuildingsFort();
  const b = BLD.find((x) => x.alive && x.done && x.def.key === TECH_DEF[key].building);
  EV.emit(E.techUp, b?.x ?? 0, 0, b?.z ?? 0, lv + 1, TECH_KEYS.indexOf(key));
}

function syncSoldiersArmor(): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (!s.alive || s.def.hero) continue;
    const oldMax = s.def.hp;
    rankSync(s);
    if (s.def.hp > oldMax) s.hp += s.def.hp - oldMax;
  }
}

function syncBuildingsFort(): void {
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive || !isAlly(HUMAN, b.f)) continue;
    raiseMaxHp(b, Math.round(b.st.hp * bldHpMul(!!(b.def.wall || b.st.range))));
  }
}

/** Raises b's max hp to `target` (never lowers it), keeping its hp share and at least the hp it has now. */
export function raiseMaxHp(b: Building, target: number): void {
  if (target <= b.mhp) return;
  const ratio = b.hp / b.mhp;
  b.mhp = target;
  b.hp = Math.min(target, Math.max(b.hp, ratio * target));
  if (b.def.wall) wallHpChanged(b.id);
}
