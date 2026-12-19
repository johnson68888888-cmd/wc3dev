// Fog texture rules: texel brightness follows the vision flags, fog off lights everything, the grid is refilled only
// when the vision version moves.
import { expect, test } from 'vitest';
import { FOG_LIGHT } from '../data/terrain.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { FOG_N, fogFill } from './fog-fill.ts';
import { fogTex, fogUpdate } from './fog-tex.ts';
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

/** The per-texel definition fogFill must reproduce byte for byte. */
function refTexel(x: number, z: number, vn: number, ex: Uint8Array, vis: Uint8Array): number {
  if (x >= vn || z >= vn) return byte(FOG_LIGHT.dark);
  if (vis[z * vn + x]) return byte(FOG_LIGHT.none);
  return byte(ex[z * vn + x] ? FOG_LIGHT.dim : FOG_LIGHT.dark);
}

function fogFillRef(n: number, vn: number, ex: Uint8Array, vis: Uint8Array, fogOff: boolean): Uint8Array {
  return Uint8Array.from({ length: n * n }, (_, o) => (fogOff ? 255 : refTexel(o % n, Math.floor(o / n), vn, ex, vis)));
}

test('fogFill matches the per-texel reference on random grids (n > vn, n == vn, fog on / off)', () => {
  let seed = 12345;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (const [n, vn] of [
    [7, 4],
    [9, 9],
    [16, 1],
    [33, 20],
  ]) {
    const ex = Uint8Array.from({ length: vn * vn }, () => +(rnd() < 0.6));
    const vis = Uint8Array.from({ length: vn * vn }, () => +(rnd() < 0.3));
    for (const fogOff of [false, true]) {
      const out = new Uint8Array(n * n).fill(77);
      fogFill(out, n, vn, ex, vis, fogOff);
      expect([...out], `${n}/${vn}/${fogOff}`).toEqual([...fogFillRef(n, vn, ex, vis, fogOff)]);
    }
  }
});
