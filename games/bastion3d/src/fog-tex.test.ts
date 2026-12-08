// Fog texture rules: texel brightness follows the vision flags, fog off lights everything, the grid is refilled only
// when the vision version moves.
import { expect, test } from 'vitest';
import { FOG_LIGHT } from './data/terrain.ts';
import { FOG_N, fogFill, fogTex, fogUpdate } from './fog-tex.ts';
import { freshGame } from './test-fixtures.ts';
import { VN, visionUpdate, visionVer, vVisible } from './vision.ts';

const byte = (l: number): number => Math.round(l * 255);

test('texels: visible lit, explored dim, unseen dark, beyond the grid dark; fog off lights all', () => {
  const ex = Uint8Array.of(1, 1, 0, 0);
  const vis = Uint8Array.of(1, 0, 0, 0);
  const out = new Uint8Array(9);
  fogFill(out, 3, 2, ex, vis, false);
  const [n, d, k] = [byte(FOG_LIGHT.none), byte(FOG_LIGHT.dim), byte(FOG_LIGHT.dark)];
  expect([...out]).toEqual([n, d, k, k, k, k, k, k, k]);
  expect(n).toBeGreaterThan(d);
  expect(d).toBeGreaterThan(k);
  fogFill(out, 3, 2, ex, vis, true);
  expect(out.every((v) => v === 255)).toBe(true);
});

test('the texture follows the vision grid and refills only on a new version', () => {
  freshGame(true);
  fogUpdate();
  const data = fogTex.image.data as Uint8Array;
  let lit = 0;
  let dark = 0;
  for (let z = 0; z < VN; z++) {
    for (let x = 0; x < VN; x++) {
      const v = data[z * FOG_N + x];
      lit += +(v === byte(FOG_LIGHT.none));
      dark += +(v === byte(FOG_LIGHT.dark));
      expect(v === byte(FOG_LIGHT.none), `${x},${z}`).toBe(vVisible[z * VN + x] === 1);
    }
  }
  expect(lit).toBeGreaterThan(0);
  expect(dark).toBeGreaterThan(0);

  const v0 = fogTex.version;
  fogUpdate();
  expect(fogTex.version).toBe(v0);
  visionUpdate();
  const ver = visionVer;
  visionUpdate();
  expect(visionVer).toBe(ver);
  vVisible[0] ^= 1;
  visionUpdate();
  expect(visionVer).toBe(ver + 1);
  fogUpdate();
  expect(fogTex.version).toBe(v0 + 1);
});
