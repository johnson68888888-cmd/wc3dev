// Vitest: every body, limb, clothing and gear variant builds a finite figure at each LOD, on the right rig parts.
import type * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { FIG_COL, type Figure, figureGeo } from './index.ts';

const C = FIG_COL;
const LODS = [0, 1, 2] as const;
const base = (F: Figure): void => {
  F.torso({ col: C.leather });
  F.hips({ col: C.leather });
  F.neck({ col: C.skin });
  F.head({ col: C.skin });
};
const VARIANTS: Record<string, (F: Figure) => void> = {
  'hair short': (F) => F.hair({ col: C.leather, style: 'short' }),
  'hair long': (F) => F.hair({ col: C.leather, style: 'long' }),
  'hair tufts': (F) => F.hair({ col: C.leather, style: 'tufts' }),
  'hat kettle': (F) => F.hat('kettle', { col: C.steel }),
  'hat brim': (F) => F.hat('brim', { col: C.leather }),
  'hat hood': (F) => F.hat('hood', { col: C.leather }),
  'hat cap': (F) => F.hat('cap', { col: C.leather }),
  'zombie head': (F) => F.head({ col: C.zskin, zombie: true, jaw: 0.03 }),
  'arms long + gloves': (F) => arms(F, { sleeve: 'long', glove: C.leather }),
  'arms short': (F) => arms(F, { sleeve: 'short' }),
  'arms bare + claws': (F) => arms(F, { sleeve: 'none', claw: true }),
  'arms torn': (F) => arms(F, { sleeve: 'torn' }),
  'legs long + boots': (F) => legs(F, { pants: 'long', boot: C.leather, bootH: 0.27 }),
  'legs torn barefoot': (F) => legs(F, { pants: 'torn', boot: null }),
  'legs shorts': (F) => legs(F, { pants: 'shorts' }),
  'legs bare': (F) => legs(F, { pants: 'none' }),
  'skirt jagged open': (F) => F.skirt({ col: C.leather, jag: 0.05, open: 0.5 }),
  'belt strap pouch': (F) => {
    F.belt();
    F.strap();
    F.pouch({ p: [0.1, 0.95, 0.12] });
  },
  'collar scarf wound': (F) => {
    F.collar({ col: C.leather });
    F.scarf({ col: C.leather });
    F.wound({ p: [0, 1.3, 0.15] });
  },
  'quiver pack': (F) => {
    F.quiver();
    F.pack();
  },
  'cuirass tassets coat': (F) => {
    F.cuirass({ col: C.steel, trim: C.brass, emblem: C.brass });
    F.tassets({ col: C.steel, trim: C.brass });
    F.coat({ col: C.leather, trim: C.brass });
  },
  cape: (F) => F.cape({ col: C.leather, lining: C.dark }),
  'pauldrons bracers knees gorget': (F) => {
    for (const s of [1, -1]) {
      F.pauldron(s, { col: C.steel, trim: C.brass });
      F.bracer(s, { col: C.steel, strap: C.leather });
      F.knee(s, { col: C.steel });
    }
    F.gorget({ col: C.steel });
  },
  crossbow: (F) => F.weapon('crossbow'),
  'crossbow ornate': (F) => F.weapon('crossbow', { ornate: true, glow: C.brass }),
  rifle: (F) => F.weapon('rifle'),
  club: (F) => F.weapon('club'),
};
function arms(F: Figure, o: Omit<Parameters<Figure['arm']>[1], 'col' | 'skin'>): void {
  for (const s of [1, -1]) F.arm(s, { col: C.leather, skin: C.skin, ...o });
}
function legs(F: Figure, o: Omit<Parameters<Figure['leg']>[1], 'col' | 'skin'>): void {
  for (const s of [1, -1]) F.leg(s, { col: C.leather, skin: C.skin, ...o });
}

/** Rig parts of the vertices the variant adds to the base figure (its vertices follow the base's). */
const addedParts = (g: THREE.BufferGeometry, from: number): Set<number> =>
  new Set(Array.from(g.getAttribute('aPart').array.slice(from)));
const withBase =
  (v: (F: Figure) => void) =>
  (F: Figure): void => {
    base(F);
    v(F);
  };
const count = (g: THREE.BufferGeometry): number => g.getAttribute('position').count;

describe('figure variants', () => {
  const baseCount = LODS.map((lod) => count(figureGeo(base, { lod })));

  it.each(Object.keys(VARIANTS))('%s adds finite geometry at every LOD, within the figure', (name) => {
    const v = VARIANTS[name] as (F: Figure) => void;
    for (const lod of LODS) {
      const g = figureGeo(withBase(v), { lod });
      expect(count(g)).toBeGreaterThan(baseCount[lod]);
      expect(g.getAttribute('position').array.every(Number.isFinite)).toBe(true);
      g.computeBoundingBox();
      const b = g.boundingBox as THREE.Box3;
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z)).toBeLessThan(1.2);
      expect(b.max.y).toBeLessThan(2.1);
    }
  });

  it('hats and hair ride the head, weapons the weapon part', () => {
    const at = (v: string): Set<number> =>
      addedParts(figureGeo(withBase(VARIANTS[v] as (F: Figure) => void)), baseCount[0]);
    for (const v of ['hat kettle', 'hat brim', 'hair long']) expect(at(v)).toEqual(new Set([1]));
    for (const v of ['crossbow', 'rifle', 'club']) expect(at(v)).toEqual(new Set([6]));
    expect(at('legs long + boots')).toEqual(new Set([4, 5, 9, 10]));
    expect(at('arms long + gloves')).toEqual(new Set([2, 3, 7, 8]));
    expect(at('cape')).toEqual(new Set([11]));
    expect(at('pauldrons bracers knees gorget')).toEqual(new Set([0, 2, 3, 4, 5, 7, 8, 9, 10]));
  });
});
