// buildingHoverText: hp, material, fire state and flammability, all from the data tables.
import { describe, expect, it } from 'vitest';
import type { Building } from '../buildings.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { BLD_MATERIAL } from '../data/material.ts';
import { buildingHoverText, MATERIAL_NAME } from './building-hover-text.ts';

const bld = (key: keyof typeof BDEF, hp: number, heat = 0): Building =>
  ({ def: BDEF[key], hp, mhp: 500, heat }) as unknown as Building;
const lines = (b: Building, burning = false): string[] => [...(buildingHoverText(b, burning).lines ?? [])];

describe('buildingHoverText', () => {
  it('title, hp and material', () => {
    const t = buildingHoverText(bld('house', 123.4), false);
    expect(t.title).toBe(BDEF.house.name);
    expect(t.lines).toContain('生命 124 / 500');
    expect(t.lines).toContain(`材质 ${MATERIAL_NAME[BLD_MATERIAL.house]}`);
  });
  it('flammable building shows heat as a share of the ignition heat', () => {
    const l = lines(bld('house', 500, BLD_RULES.igniteHeat / 4));
    expect(l).toContain('火情 受热 25%');
    expect(l).toContain(`易燃度 ${Math.round((BDEF.house.flammable ?? 0) * 100)}%`);
  });
  it('burning overrides heat', () => {
    expect(lines(bld('house', 500, 0.5), true)).toContain('火情 燃烧中');
  });
  it('non-flammable building has no fire line', () => {
    const l = lines(bld('swall', 500));
    expect((BDEF.swall as { flammable?: number }).flammable ?? 0).toBe(0);
    expect(l).toContain('不可燃');
    expect(l.some((x) => x.startsWith('火情'))).toBe(false);
  });
});
