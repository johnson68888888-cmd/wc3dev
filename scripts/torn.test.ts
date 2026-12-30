// No new model may smear foreign pieces of its picture over the surface. Models from before this rule are listed with
// what they show today. The list only shrinks: node scripts/torn.ts --update
import { expect, test } from 'vitest';
import { known, shipped, TOLERATED, tornArea, tornShare } from './torn.ts';

test('a triangle across two islands of the picture counts by its area', () => {
  const at = [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0];
  const index = [0, 1, 2, 1, 3, 2, 0, 1, 2, 1, 3, 2, 0, 1, 2, 4, 5, 6];
  const flat = [0, 0, 0.1, 0, 0, 0.1, 0.1, 0.1];
  expect(tornArea([...at, 0, 0, 0, 1, 0, 0, 0, 1, 0], [...flat, 0, 0, 0.1, 0, 0, 0.1], index)).toBe(0);
  expect(tornArea([...at, 0, 0, 0, 1, 0, 0, 0, 1, 0], [...flat, 0, 0, 0.9, 0.8, 0, 0.1], index)).toBeCloseTo(100 / 6);
});
test('no model shows more torn surface than it may', { timeout: 60_000 }, async () => {
  const list = known();
  const files = shipped();
  const wrong: string[] = [];
  for (const file of files) {
    const share = await tornShare(file);
    const limit = list.get(file) ?? TOLERATED;
    if (share > limit + 0.05)
      wrong.push(`${file}: ${share.toFixed(1)}% torn, ${limit}% allowed. Reduce without Permissive`);
    else if (list.has(file) && share <= TOLERATED) wrong.push(`${file}: sound now, run node scripts/torn.ts --update`);
  }
  for (const file of list.keys()) if (!files.includes(file)) wrong.push(`${file}: gone, still in scripts/torn.txt`);
  expect(wrong).toEqual([]);
});
