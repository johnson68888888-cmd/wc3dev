// Vitest: plate shells face outward with an inward back and a rim facing off the plate; the armour kit builds a whole
// knight (every piece, every surface class, lighter LOD) inside a human-sized box.

import type * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { figureGeo } from './figure.ts';
import { armorKit as K } from './kit.ts';
import type { KitLook } from './kit-core.ts';
import { shellGeo, taper } from './plate.ts';

const LOOK: KitLook = {
  plate: [0.1, 0.13, 0.17],
  edge: [0.3, 0.36, 0.43],
  dark: [0.01, 0.01, 0.02],
  cloth: [0.02, 0.02, 0.05],
  leather: [0.08, 0.04, 0.02],
  bone: [0.5, 0.46, 0.38],
  horn: [0.3, 0.27, 0.22],
  glow: [0.3, 0.9, 1.3],
  ids: { metal: 3, cloth: 0, leather: 4, bone: 6, glow: 5, eye: 2 },
};

/** share of vertices whose normal agrees with `want(p)` (dot > 0) */
function agree(g: THREE.BufferGeometry, keep: (p: number[]) => boolean, want: (p: number[]) => number[]): number {
  const pos = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  let n = 0;
  let ok = 0;
  for (let i = 0; i < pos.count; i++) {
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    if (!keep(p)) continue;
    const w = want(p);
    n++;
    if (nrm.getX(i) * w[0] + nrm.getY(i) * w[1] + nrm.getZ(i) * w[2] > 0) ok++;
  }
  return n ? ok / n : 0;
}

describe('shellGeo', () => {
  const o = { prof: taper(0, 1, 0.3, 1), rx: 0.1, rz: 0.1, a0: -1.4, a1: 1.4, thick: 0.02, bevel: 0.008 };
  const radial = (p: number[]): number[] => [p[0], 0, p[2]];
  const rad = (p: number[]): number => Math.hypot(p[0], p[2]);

  it('faces out on the outer surface and in on the back', () => {
    const { face } = shellGeo(o);
    expect(agree(face, (p) => rad(p) > 0.097 && p[1] > 0.03 && p[1] < 0.27, radial)).toBeGreaterThan(0.98);
    const back = agree(face, (p) => rad(p) < 0.083 && p[1] > 0.03 && p[1] < 0.27, radial);
    expect(back).toBeLessThan(0.02);
  });

  it('bevels the rim so the edge faces off the plate', () => {
    const { edge } = shellGeo(o);
    const top = agree(
      edge,
      (p) => p[1] > 0.29,
      () => [0, 1, 0],
    );
    expect(top).toBeGreaterThan(0.95);
    const side = agree(
      edge,
      (p) => p[0] > 0.09 && p[1] > 0.05 && p[1] < 0.25,
      () => [Math.cos(1.4), 0, -Math.sin(1.4)],
    );
    expect(side).toBeGreaterThan(0.9);
  });

  it('bumps the surface by a share of the radius', () => {
    const flat = shellGeo(o).face;
    const bumped = shellGeo({ ...o, bump: () => 0.2 }).face;
    flat.computeBoundingBox();
    bumped.computeBoundingBox();
    expect((bumped.boundingBox?.max.z ?? 0) / (flat.boundingBox?.max.z ?? 1)).toBeCloseTo(1.2, 1);
  });
});

const knight = (F: Parameters<Parameters<typeof figureGeo>[0]>[0]): void => {
  F.torso({ col: LOOK.dark });
  K.chestPlate(F, LOOK);
  K.neckGuard(F, LOOK);
  K.skullBelt(F, LOOK);
  K.thighLames(F, LOOK);
  K.tabard(F, LOOK);
  for (const s of [1, -1]) {
    K.spikedPauldron(F, LOOK, s);
    K.rerebrace(F, LOOK, s);
    K.vambrace(F, LOOK, s);
    K.cuisse(F, LOOK, s);
    K.kneeCop(F, LOOK, s);
    K.greave(F, LOOK, s);
    K.sabaton(F, LOOK, s);
  }
  K.greatHelm(F, LOOK);
  K.greatsword(F, LOOK);
};

describe('armorKit', () => {
  const geo = figureGeo(knight);
  const lo = figureGeo(knight, { lod: 2 });

  it('paints every surface class of the look', () => {
    const skin = new Set(geo.getAttribute('aSkin').array);
    for (const id of Object.values(LOOK.ids)) expect(skin.has(id)).toBe(true);
  });

  it('fits a human-sized box with horns above and the sword below the hand', () => {
    geo.computeBoundingBox();
    const b = geo.boundingBox as THREE.Box3;
    expect(b.max.y).toBeGreaterThan(2);
    expect(b.max.y).toBeLessThan(2.3);
    expect(b.min.y).toBeLessThan(-0.3);
    expect(b.max.x - b.min.x).toBeLessThan(0.9);
  });

  it('is lighter in the low LOD', () => {
    expect(lo.getAttribute('position').count).toBeLessThan(geo.getAttribute('position').count * 0.6);
  });
});
