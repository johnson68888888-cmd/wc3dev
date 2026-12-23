// Hover tip of a building in the world: construction, hp, material, fire state (burning or heat) and flammability.
// Pure text.

import type { Building } from '../buildings/buildings.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { type Material, materialAt } from '../data/material.ts';
import { t } from '../i18n/t.ts';
import { SUPPORT_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { industryProgress } from './horde-progress.ts';
import type { RichTip } from './state.ts';

export const MATERIAL_NAME: Record<Material, string> = { wood: t`木`, stone: t`石`, flesh: t`血肉`, metal: t`金属` };

const pct = (f: number): number => Math.round(f * 100);

/** A site's construction line, e.g. '建造中 68%（剩余 4.2 秒）': the percentage floored (it never reads ahead of the
 *  bar), the seconds left at `buildSpeed` (G.rules.buildSpeed) rounded up to a tenth. */
export function buildText(
  b: Pick<Building, 'prog' | 'def'> & Partial<Pick<Building, 'buildTime'>>,
  buildSpeed: number,
): string {
  const f = Math.min(1, Math.max(0, b.prog));
  const left = Math.ceil(((1 - f) * (b.buildTime ?? b.def.bt) * 10) / buildSpeed - 1e-9) / 10;
  return t`建造中 ${Math.floor(f * 100)}%（剩余 ${left.toFixed(1)} 秒）`;
}

/** Tip for building b; `burning` is bBurning(b) (kept out so this stays free of the grid). */
export function buildingHoverText(b: Building, burning: boolean): RichTip {
  const flam = b.st.flammable ?? 0;
  const lines = b.done ? [] : [buildText(b, G.rules.buildSpeed)];
  const work = industryProgress(b);
  if (work) lines.push(`${work.title} ${work.pct}%`);
  else if (b.def.note && b.def.essence !== undefined) lines.push(b.def.note);
  if (b.winter > 0) lines.push(t`凛冬升级中（剩余 ${(b.winter / G.rules.buildSpeed).toFixed(1)} 秒）`);
  if (b.def.key === 'gate') lines.push(t`我方可过，敌人当墙`);
  lines.push(t`生命 ${Math.ceil(b.hp)} / ${b.mhp}`, t`材质 ${MATERIAL_NAME[materialAt(b.def.key, b.lv)]}`);
  if (flam <= 0) lines.push(t`不可燃`);
  else {
    lines.push(burning ? t`火情 燃烧中` : t`火情 受热 ${pct(Math.min(1, b.heat / BLD_RULES.igniteHeat))}%`);
    lines.push(t`易燃度 ${pct(flam)}%`);
  }
  return { title: b.f === SUPPORT_F ? t`盟军 · ${b.st.name}` : b.st.name, lines };
}
