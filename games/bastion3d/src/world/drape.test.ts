// Drape: vertices follow the ground at their own height, at any scale.
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { RangeBand } from '../buildings/range-band.ts';
import { newGame } from '../sim/game.ts';
import { Drape } from './drape.ts';
import { HALF } from './grid.ts';
import { gCorner, groundY } from './heights.ts';

test('a drape rides at its own height over the ground under every vertex', () => {
  newGame(1);
  for (let i = 0; i < gCorner.length; i++) gCorner[i] = (i * 7) % 5;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 0.5, -1]), 3));
  const d = new Drape(geo);
  const x = HALF / 3 + 0.3;
  const at = (i: number): number => geo.getAttribute('position').getY(i) + groundY(x, 2.6);
  for (const r of [1, 2]) {
    d.lay(x, 2.6, r);
    expect(at(0)).toBeCloseTo(groundY(x, 2.6));
    expect(at(1)).toBeCloseTo(groundY(x + r, 2.6));
    expect(at(2)).toBeCloseTo(groundY(x, 2.6 - r) + 0.5);
  }
});

test('tower range bands keep the combat radius and constant thickness when switching selections', () => {
  newGame(1);
  const band = new RangeBand(0.058);
  const p = band.geo.getAttribute('position');
  for (const r of [8, 24, 8]) {
    band.lay(1, 2, r);
    for (let i = 0; i < p.count; i += 17) {
      const x = p.getX(i) * r;
      const z = p.getZ(i) * r;
      expect(Math.hypot(x, z)).toBeCloseTo(i < p.count / 2 ? r - 0.058 : r, 5);
      expect(p.getY(i) + groundY(1, 2)).toBeCloseTo(groundY(1 + x, 2 + z));
    }
  }
});
