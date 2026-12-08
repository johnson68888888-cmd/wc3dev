// Vitest: which buildings rise as sites, the cut rising from the ground over the whole model, the edge slab size.
import { describe, expect, it } from 'vitest';
import { BDEF, type BuildingDef } from './data/buildings.ts';
import { BUILDING_FX } from './data/view.ts';
import { edgeSize, SITE_KEYS, siteCut } from './site-logic.ts';

const LOOK = BUILDING_FX.site;

describe('site view logic', () => {
  it('shows a site for every building but walls', () => {
    const defs = Object.values(BDEF) as BuildingDef[];
    expect([...SITE_KEYS].sort()).toEqual(
      defs
        .filter((d) => !d.wall)
        .map((d) => d.key)
        .sort(),
    );
    expect(SITE_KEYS.length).toBeGreaterThan(0);
  });

  it('raises the cut from the ground to the top of the model with progress', () => {
    for (const k of SITE_KEYS) {
      const y = 2.5;
      expect(siteCut(k, y, 0)).toBe(y);
      expect(siteCut(k, y, 0.5)).toBeCloseTo(y + (BDEF[k].h * LOOK.top) / 2);
      expect(siteCut(k, y, 1) - y).toBeGreaterThanOrEqual(BDEF[k].h);
    }
  });

  it('spans the footprint with a thin edge slab', () => {
    for (const k of SITE_KEYS) {
      const [sx, sy, sz] = edgeSize(k);
      expect([sx, sy, sz]).toEqual([BDEF[k].w * LOOK.edgeW, LOOK.edgeH, BDEF[k].w * LOOK.edgeW]);
      expect(sx).toBeGreaterThanOrEqual(BDEF[k].w);
    }
  });

  it('returns the same edge size reference on repeated calls', () => {
    for (const k of SITE_KEYS) expect(edgeSize(k)).toBe(edgeSize(k));
  });
});
