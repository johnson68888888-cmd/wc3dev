// Ranked zombies draw their own figures: every rank maps to a ranked variant of its type, within triangle budgets.
import type * as THREE from 'three/webgpu';
import { expect, test } from 'vitest';
import { CAMPS } from '../data/camps.ts';
import { CROWD_LOOKS, foeModel } from '../data/crowd-variants.ts';
import { ELITE } from '../data/night.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { ZGEO, ZVAR_COMMON, ZVAR_RANK } from './crowd-models.ts';

const tris = (g: THREE.BufferGeometry): number => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

/** The variant a zombie of `type` and `rank` draws, as zombie-view.ts picks it. */
const ranked = (type: number, rank: number): number => ZVAR_RANK[type]?.[rank] ?? -1;

test('elites, champions and every camp leader have a ranked figure of their own type', () => {
  for (const [rank, e] of ELITE.entries()) {
    if (!e) continue;
    const v = ranked(e.type, rank);
    expect(v).toBeGreaterThanOrEqual(ZVAR_COMMON[e.type]);
    expect(v).toBeLessThan(ZGEO[e.type].length);
  }
  for (const t of CAMPS.tiers) {
    const v = ranked(t.leader, ZRANK.leader);
    expect(v).toBeGreaterThanOrEqual(ZVAR_COMMON[t.leader]);
    expect(v).toBeLessThan(ZGEO[t.leader].length);
  }
  for (const row of ZVAR_RANK) expect(row[ZRANK.none]).toBe(-1);
});

test('ranked figures stay within 1.75x the triangles of their type common look, per LOD', () => {
  for (const [type, vs] of ZGEO.entries())
    for (const v of vs.slice(ZVAR_COMMON[type]))
      for (const k of ['hi', 'lo', 'lo2', 'lo3'] as const) expect(tris(v[k])).toBeLessThan(tris(vs[0][k]) * 1.75);
});

test('the portrait and the battlefield use the same variant slots, including both bosses', () => {
  expect(CROWD_LOOKS.map((row) => row.length)).toEqual(ZGEO.map((row) => row.length));
  expect(foeModel(ZTYPE.walker, ZRANK.none, 0)).toBe('walker');
  expect(foeModel(ZTYPE.walker, ZRANK.none, 1)).toBe('coat');
  expect(foeModel(ZTYPE.fat, ZRANK.champion, 0)).toBe('champion');
  expect(foeModel(ZTYPE.fat, ZRANK.father, 0)).toBe('father');
  expect(foeModel(ZTYPE.boss, ZRANK.none, 0)).toBe('king');
});
