// Hover tip of a building in the world: hp, material, fire state (burning or heat) and flammability. Pure text.
import type { Building } from '../buildings.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BLD_MATERIAL, type Material } from '../data/material.ts';
import type { RichTip } from './state.ts';

export const MATERIAL_NAME: Record<Material, string> = { wood: '木', stone: '石' };

const pct = (f: number): number => Math.round(f * 100);

/** Tip for building b; `burning` is bBurning(b) (kept out so this stays free of the grid). */
export function buildingHoverText(b: Building, burning: boolean): RichTip {
  const flam = b.def.flammable ?? 0;
  const lines = [`生命 ${Math.ceil(b.hp)} / ${b.mhp}`, `材质 ${MATERIAL_NAME[BLD_MATERIAL[b.def.key]]}`];
  if (flam <= 0) lines.push('不可燃');
  else {
    lines.push(burning ? '火情 燃烧中' : `火情 受热 ${pct(Math.min(1, b.heat / BLD_RULES.igniteHeat))}%`);
    lines.push(`易燃度 ${pct(flam)}%`);
  }
  return { title: b.def.name, lines };
}
