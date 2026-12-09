// Vitest: which buildings rise as sites, the cut rising from the ground over the whole model, the scaffold poles.
import { describe, expect, it } from 'vitest';
import { BDEF, type BuildingDef } from './data/buildings.ts';
import { BUILDING_FX } from './data/view.ts';
import { POLES, poleBox, SITE_KEYS, siteCut } from './site-logic.ts';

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

  it('stands posts at the corners outside the footprint, from the ground to above the cut', () => {
    const out = new Float32Array(6);
    for (const k of SITE_KEYS) {
      const y = 1.5;
      const cut = siteCut(k, y, 0.4);
      const xs = new Set<number>();
      for (let i = 0; i < 4; i++) {
        const [dx, cy, dz, sx, sy, sz] = poleBox(k, i, y, cut, out);
        expect(Math.min(Math.abs(dx), Math.abs(dz))).toBeGreaterThan(BDEF[k].w / 2);
        expect(cy - sy / 2).toBeCloseTo(y);
        expect(cy + sy / 2).toBeCloseTo(cut + LOOK.above);
        expect([sx, sz]).toEqual([out[3], out[3]]);
        xs.add(Math.sign(dx) * 2 + Math.sign(dz));
      }
      expect(xs.size).toBe(4);
    }
  });

  it('rings the cut with beams joining the posts', () => {
    const out = new Float32Array(6);
    for (const k of SITE_KEYS) {
      const span = BDEF[k].w * LOOK.span;
      for (let i = 4; i < POLES; i++) {
        const [dx, cy, dz, sx, sy, sz] = poleBox(k, i, 0, 2, out);
        expect(cy).toBe(2);
        expect(sy).toBeCloseTo(LOOK.pole);
        expect(Math.max(sx, sz)).toBeCloseTo(span + LOOK.pole);
        expect(Math.abs(dx) + Math.abs(dz)).toBeCloseTo(span / 2);
      }
    }
  });

  it('writes into the given buffer', () => {
    const out = new Float32Array(6);
    for (let i = 0; i < POLES; i++) expect(poleBox(SITE_KEYS[0], i, 0, 1, out)).toBe(out);
  });
});
