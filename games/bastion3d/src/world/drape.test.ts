// Drape: vertices follow the ground at their own height, at any scale.
import * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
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
