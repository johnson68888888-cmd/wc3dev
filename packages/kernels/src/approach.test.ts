// Scalar reference for the walk probe. In particular, two nearly parallel rays of different
// lengths do not sample a gate at the same fractions of a metre.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { OverlapKernel } from './index.ts';
import type { SightGrid } from './sight.ts';

const EDGE = 48;
const N = 1024;
const PROBE = 0.35;
const FIELD = { minX: -24, minZ: -24, cols: 24, rows: 24, cell: 2 };
interface Origin {
  x: number;
  z: number;
  width: number;
  reach: number;
  pass: number;
}

function free(s: SightGrid, x: number, z: number, pass: number): boolean {
  if (x < 0 || z < 0 || x >= EDGE || z >= EDGE) return false;
  const key = x + EDGE * z;
  return !s.land[key] || (pass !== 0 && s.gates[key] === pass);
}

function clear(s: SightGrid, p: Origin, i: number): boolean {
  const dx = s.x[i] - p.x;
  const dz = s.z[i] - p.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  if (distance <= p.reach + s.radius[i] + 1e-7) return true;
  const n = Math.ceil(distance / PROBE);
  for (let j = 1; j <= n; j++) {
    const t = j / n;
    for (let k = 0; k < 4; k++) {
      const x = Math.floor(p.x + dx * t + (k & 1 ? p.width : -p.width) + EDGE / 2);
      const z = Math.floor(p.z + dz * t + (k & 2 ? p.width : -p.width) + EDGE / 2);
      if (!free(s, x, z, p.pass)) return false;
    }
  }
  return true;
}

function reference(o: OverlapKernel, s: SightGrid, p: Origin, range: number): number {
  const n = o.gather(p.x, p.z, range + 1.6);
  let answer = -1;
  let best = Number.POSITIVE_INFINITY;
  for (let k = 0; k < n; k++) {
    const i = o.hits[k];
    const d = Math.sqrt(o.hitD2[k]) - s.radius[i];
    if (s.radius[i] < 0 || d > range || d >= best || !clear(s, p, i)) continue;
    best = d;
    answer = i;
  }
  return answer;
}

function populate(o: OverlapKernel, s: SightGrid, rand: () => number): void {
  for (let i = 0; i < N; i++) {
    s.radius[i] = i % 7 ? (i % 5) * 0.4 : -1;
    s.x[i] = i % 4 ? rand() * EDGE - EDGE / 2 : (i % 18) + 0.5;
    s.z[i] = i % 4 ? rand() * EDGE - EDGE / 2 : 0;
  }
  o.build(N, s.x, s.z);
  for (let i = 0; i < N; i += 11) s.x[i] -= rand();
  for (let j = 0; j < s.land.length; j++) {
    s.land[j] = rand() < 0.34 ? 1 : 0;
    s.gates[j] = rand() < 0.4 ? (j % 2) + 1 : 0;
  }
}

test('melee shadows preserve contact, tie order, map seams and gate permissions at every width', () => {
  const o = new OverlapKernel(FIELD, N, 1, EDGE);
  const s = o.sight;
  if (!s) throw Error('Expected a sight grid');
  const rand = rng(23069);
  populate(o, s, rand);
  s.track();
  const widths = [0, 0.3, 0.499999999, 0.5, 0.68];
  for (let k = 0; k < 1024; k++) {
    const x = k % 8 ? rand() * EDGE - EDGE / 2 : (k % 23) - 0.3;
    const z = k % 8 ? rand() * EDGE - EDGE / 2 : 0;
    const p = { x, z, width: widths[k % widths.length], reach: k % 4 ? 0 : 1.85, pass: k % 3 };
    const range = 2 + rand() * 18;
    const expected = reference(o, s, p, range);
    expect(s.approach(x, z, range, 1.6, p.reach, PROBE, p.width, p.pass)).toBe(expected);
    expect(s.approach(x, z, range, 1.6, p.reach, PROBE, p.width, p.pass, true)).toBe(expected);
  }
  o.free();
});
