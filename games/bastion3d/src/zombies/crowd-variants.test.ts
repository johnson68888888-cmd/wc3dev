// Ranked zombies draw their own figures: every rank maps to a ranked variant of its type.
import { expect, test } from 'vitest';
import { CAMPS } from '../data/camps.ts';
import { CROWD_LOOKS, foeModel, ZVAR_COMMON, ZVAR_RANK } from '../data/crowd-variants.ts';
import { ELITE } from '../data/night.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';

/** The variant a zombie of `type` and `rank` draws, as zombie-view.ts picks it. */
const ranked = (type: number, rank: number): number => ZVAR_RANK[type]?.[rank] ?? -1;

test('elites, champions and every camp leader have a ranked figure of their own type', () => {
  for (const [rank, e] of ELITE.entries()) {
    if (!e) continue;
    const v = ranked(e.type, rank);
    expect(v).toBeGreaterThanOrEqual(ZVAR_COMMON[e.type]);
    expect(v).toBeLessThan(CROWD_LOOKS[e.type].length);
  }
  for (const t of CAMPS.tiers) {
    const v = ranked(t.leader, ZRANK.leader);
    expect(v).toBeGreaterThanOrEqual(ZVAR_COMMON[t.leader]);
    expect(v).toBeLessThan(CROWD_LOOKS[t.leader].length);
  }
  for (const row of ZVAR_RANK) expect(row[ZRANK.none]).toBe(-1);
});

test('the portrait and the battlefield use the same variant slots, including both bosses', () => {
  expect(foeModel(ZTYPE.walker, ZRANK.none, 0)).toBe('walker');
  expect(foeModel(ZTYPE.walker, ZRANK.none, 1)).toBe('coat');
  expect(foeModel(ZTYPE.fat, ZRANK.champion, 0)).toBe('champion');
  expect(foeModel(ZTYPE.fat, ZRANK.father, 0)).toBe('father');
  expect(foeModel(ZTYPE.boss, ZRANK.none, 0)).toBe('king');
});
