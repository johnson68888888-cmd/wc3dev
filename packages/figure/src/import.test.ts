// Vitest: an A-posed, rescaled procedural figure re-imported by importFigure gets its parts, joints and weapon back.
import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { evalBlendedPoint, FIG_COL, FIG_PIV, type Figure, figureGeo, importFigure, PART, zeroPose } from './index.ts';

const knight = (F: Figure): void => {
  F.torso({ col: FIG_COL.leather });
  F.head({ col: FIG_COL.zskin });
  for (const s of [1, -1]) {
    F.arm(s, { col: FIG_COL.leather, skin: FIG_COL.zskin });
    F.leg(s, { col: FIG_COL.leather, skin: FIG_COL.zskin });
  }
  F.cape({ col: FIG_COL.leather, h: 1.1, r0: 0.17, r1: 0.3, open: 3.5 });
  F.weapon('club');
};

/** The figure in an A-pose at 30x scale and an offset, as an exported humanoid mesh would arrive. */
function aPosed(): { src: THREE.BufferGeometry; geo: THREE.BufferGeometry; mask: Uint8Array; h: number } {
  const src = figureGeo(knight);
  src.computeBoundingBox();
  const h = (src.boundingBox?.max.y ?? 0) - (src.boundingBox?.min.y ?? 0);
  const A = zeroPose({ armLz: 0.55, armRz: -0.55 });
  const pos = src.getAttribute('position');
  const part = src.getAttribute('aPart');
  const p2 = src.getAttribute('aPart2') as THREE.BufferAttribute | undefined;
  const out = new Float32Array(pos.count * 3);
  const mask = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const p = evalBlendedPoint(A, FIG_PIV, part.getX(i), p2?.getX(i) ?? 0, p2?.getY(i) ?? 0, [
      pos.getX(i),
      pos.getY(i),
      pos.getZ(i),
    ]);
    out.set([p[0] * 30 + 4, p[1] * 30 + 2, p[2] * 30 - 3], i * 3);
    mask[i] = part.getX(i) === PART.weapon ? 1 : 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(out, 3));
  if (src.index) geo.setIndex(src.index.clone());
  geo.computeVertexNormals();
  return { src, geo, mask, h };
}

const dist = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('importFigure', () => {
  const { src, geo, mask, h } = aPosed();
  const r = importFigure(geo, { h, weapon: mask });

  it('labels most body vertices with the part the procedural rig gave them', () => {
    const want = src.getAttribute('aPart');
    const got = r.geo.getAttribute('aPart');
    let ok = 0;
    let n = 0;
    for (let i = 0; i < want.count; i++) {
      if (mask[i]) continue;
      n++;
      if (want.getX(i) === got.getX(i)) ok++;
    }
    expect(ok / n).toBeGreaterThan(0.6);
  });

  it('finds shoulders, hips and the grip within a few centimetres of the rig', () => {
    for (const i of [2, 3]) expect(dist(r.piv[i], FIG_PIV[i])).toBeLessThan(0.05);
    for (const i of [4, 5]) expect(dist(r.piv[i], FIG_PIV[i])).toBeLessThan(0.06);
    expect(dist(r.piv[10], FIG_PIV[10])).toBeLessThan(0.08);
  });

  it('lowers the A-pose arms to hang and puts the weapon in the right hand', () => {
    expect(r.fit.hand[0][1]).toBeLessThan(0.95);
    expect(r.fit.hand[1][1]).toBeLessThan(0.95);
    const pos = r.geo.getAttribute('position');
    let near = 0;
    let n = 0;
    for (let i = 0; i < pos.count; i++) {
      if (!mask[i]) continue;
      n++;
      if (Math.abs(pos.getX(i) - r.piv[10][0]) < 0.12 && Math.abs(pos.getZ(i) - r.piv[10][2]) < 0.15) near++;
    }
    expect(near / n).toBeGreaterThan(0.8);
  });

  it('stands on the ground at the asked height with blend attributes', () => {
    r.geo.computeBoundingBox();
    expect(r.geo.boundingBox?.min.y).toBeCloseTo(0, 1);
    expect(r.geo.hasAttribute('aPart2')).toBe(true);
    expect(r.piv).toHaveLength(12);
  });
});
