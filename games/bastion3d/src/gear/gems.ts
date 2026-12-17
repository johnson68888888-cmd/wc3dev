// Socket effects and inventory transfers. Grade is part of the material key.

import { GEAR } from '../data/affixes.ts';
import { GEM_SKILLS, GEM_VALUES, JEWELS, type Jewel, MATS, type MatKey } from '../data/forge.ts';
import type { SkillKey } from '../data/skills.ts';
import { G } from '../sim/game-state.ts';
import type { Gear, GearStats } from './gear.ts';
import { grantJewel, socketCount } from './jewels.ts';
import { gemFactor } from './upgrade.ts';
export function ensureHoles(g: Gear): void {
  const count = socketCount(g);
  if (!count) return;
  g.holes ??= [];
  while (g.holes.length < count) g.holes.push(null);
}
function jewelInfo(j: Jewel): [number, number] {
  for (const [i, row] of JEWELS.entries()) {
    const t = (row as readonly MatKey[]).indexOf(j);
    if (t >= 0) return [i, t];
  }
  throw Error('invalid jewel');
}
export function refund(j: Jewel): void {
  const [color, grade] = jewelInfo(j);
  if (grade === 0) grantJewel(color);
  else if (grade === 1) grantJewel(color, 3);
  else G.mats[j]++;
}
export function emptyHoles(g: Gear): void {
  for (const j of g.holes ?? []) if (j) refund(j);
  delete g.holes;
}
export function weaponBonus(key: SkillKey): number {
  const g = G.hero.items[0];
  if (!g || typeof g === 'string' || !g.holes) return 0;
  const i = (GEM_SKILLS[G.hero.kind] as readonly string[]).indexOf(key);
  if (i < 0) return 0;
  let value = 0;
  for (const j of g.holes) {
    if (!j) continue;
    const grade = (JEWELS[i] as readonly string[]).indexOf(j);
    if (grade >= 0) value += GEM_VALUES.weapon[i][grade];
  }
  return value * gemFactor(g);
}
export function jewelStats(g: Gear, b: GearStats): void {
  const slot = GEAR[g.base].slot;
  if (slot === 'weapon' || !g.holes) return;
  for (const j of g.holes) {
    if (!j) continue;
    const [i, t] = jewelInfo(j);
    if (slot === 'trinket') {
      addUtility(b, i, GEM_VALUES.trinket[i][t] * gemFactor(g));
    } else b[(['str', 'agi', 'int'] as const)[i]] += GEM_VALUES.armor[t] * gemFactor(g);
  }
}
export function jewelText(g: Gear, j: Jewel): string {
  const [i, t] = jewelInfo(j);
  const slot = GEAR[g.base].slot;
  const w = GEM_VALUES.weapon[i][t] * gemFactor(g);
  let note = `${['力量', '敏捷', '智力'][i]} +${GEM_VALUES.armor[t] * gemFactor(g)}`;
  if (slot === 'weapon') note = `${['一技能伤害 +', '二技能效果 +', '大招冷却 -'][i] + Math.round(w * 100)}%`;
  if (slot === 'trinket') {
    const v = GEM_VALUES.trinket[i][t] * gemFactor(g);
    note = i ? `${['', '攻速', '暴击率'][i]} +${Math.round(v * 100)}%` : `生命 +${v}`;
  }
  return `${MATS[j]} · ${note}`;
}
export function isUltimateGem(key: SkillKey): boolean {
  return GEM_SKILLS[G.hero.kind][2] === key;
}

export function moveJewels(from: unknown, to: unknown): void {
  if (!from || !to || typeof from !== 'object' || typeof to !== 'object') return;
  const old = from as Gear;
  const next = to as Gear;
  if (!old.holes?.length) return;
  ensureHoles(next);
  for (const [i, j] of old.holes.entries()) {
    if (!j) continue;
    const index = next.holes?.indexOf(null) ?? -1;
    if (index >= 0 && next.holes) next.holes[index] = j;
    else refund(j);
    old.holes[i] = null;
  }
}

function addUtility(b: GearStats, i: number, v: number): void {
  if (i === 0) b.hp += v;
  else if (i === 1) b.rate *= 1 - v;
  else b.crit += v;
}
