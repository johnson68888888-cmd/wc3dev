// Vitest: figure geometry attributes, rig parts, LOD reduction, dropped eye glow in the low LOD, skirt drape.
import { describe, expect, it } from 'vitest';
import { FIG_COL, type Figure, figureGeo, PART } from './index.ts';

const zombie = (F: Figure): void => {
  F.torso({ col: FIG_COL.zskin });
  F.head({ col: FIG_COL.zskin, zombie: true, jaw: 0.02 });
  for (const s of [1, -1]) {
    F.arm(s, { col: FIG_COL.leather, skin: FIG_COL.zskin, sleeve: 'torn', claw: true });
    F.leg(s, { col: FIG_COL.leather, skin: FIG_COL.zskin, pants: 'torn', boot: null });
  }
  F.weapon('club');
};
const values = (a: ArrayLike<number>): Set<number> => new Set(Array.from(a));

describe('figureGeo', () => {
  it('tags every vertex with colour, rig part and skin flag', () => {
    const g = figureGeo(zombie);
    const n = g.getAttribute('position').count;
    expect(g.getAttribute('color').count).toBe(n);
    expect(values(g.getAttribute('aPart').array)).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]));
    expect(values(g.getAttribute('aSkin').array)).toEqual(new Set([0, 1, 2]));
  });

  it('the low LODs are much lighter and have no glowing eyes', () => {
    const hi = figureGeo(zombie).getAttribute('position').count;
    const lo = figureGeo(zombie, { lod: 1 });
    const lo2 = figureGeo(zombie, { lod: 2 });
    expect(lo.getAttribute('position').count).toBeLessThan(hi / 2);
    expect(lo2.getAttribute('position').count).toBeLessThan(lo.getAttribute('position').count * 0.75);
    expect(values(lo.getAttribute('aSkin').array).has(2)).toBe(false);
    expect(values(lo2.getAttribute('aSkin').array).has(2)).toBe(false);
    const lo3 = figureGeo(zombie, { lod: 3 }).getAttribute('position').count;
    expect(lo3).toBeLessThan(lo2.getAttribute('position').count * 0.6);
  });

  it('stands on the ground and is about 1.75 m tall', () => {
    const g = figureGeo(zombie);
    g.computeBoundingBox();
    expect(g.boundingBox?.min.y).toBeGreaterThan(-0.05);
    expect(g.boundingBox?.max.y).toBeCloseTo(1.75, 1);
  });

  it('a blended skirt hem follows the thigh on its side (drape)', () => {
    const g = figureGeo(
      (F) => {
        zombie(F);
        F.skirt({ col: FIG_COL.leather, y0: 0.98, h: 0.42, r0: 0.22, r1: 0.28 });
      },
      { blend: true },
    );
    const pos = g.getAttribute('position');
    const part = g.getAttribute('aPart');
    const p2 = g.getAttribute('aPart2');
    let hem = 0;
    for (let i = 0; i < pos.count; i++) {
      if (part.getX(i) !== PART.torso || pos.getZ(i) < 0.05) continue;
      if (pos.getY(i) > 0.7 || Math.abs(pos.getX(i)) < 0.15) continue;
      expect(p2.getX(i)).toBe(pos.getX(i) > 0 ? PART.legL : PART.legR);
      expect(p2.getY(i)).toBeGreaterThan(0.5);
      hem++;
    }
    expect(hem).toBeGreaterThan(5);
  });
});
