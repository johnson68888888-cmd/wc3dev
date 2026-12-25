// Vitest: which buildings rise as sites, the cut rising from the ground over the whole model, the Tripo scaffold.

import { describe, expect, it } from 'vitest';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
import { ownShow } from '../data/def-shape.ts';
import { BUILDING_FX } from '../data/view.ts';
import { SITE_KEYS, siteCut, trestleHeight, trestleWidth } from './site-logic.ts';

const LOOK = BUILDING_FX.site;

describe('site view logic', () => {
  it('shows a site for every building but walls and machines', () => {
    const defs = Object.values(BDEF) as BuildingDef[];
    expect([...SITE_KEYS].sort()).toEqual(
      defs
        .filter((d) => !d.wall && !ownShow(d))
        .map((d) => d.key)
        .sort(),
    );
    expect(SITE_KEYS.length).toBeGreaterThan(0);
  });

  it('raises the cut from the ground to the top of the model with progress', () => {
    const y = 2.5;
    expect(siteCut(3, y, 0)).toBe(y);
    expect(siteCut(3, y, 0.5)).toBeCloseTo(y + 1.5);
    expect(siteCut(3, y, 1)).toBeCloseTo(y + 3);
  });

  it('keeps the frame outside the footprint and raises its deck above the cut', () => {
    for (const key of SITE_KEYS) {
      expect(trestleWidth(key)).toBeGreaterThan(BDEF[key].w);
      for (const ground of [-1, 2])
        for (const progress of [0, 0.4, 1]) {
          const cut = siteCut(4, ground, progress);
          expect(ground + trestleHeight(ground, cut)).toBeCloseTo(cut + LOOK.above);
        }
    }
  });
});
