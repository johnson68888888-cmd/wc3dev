// The full horde's income and mutation table in design/horde-buildings.md match the sim and status tips.
import { expect, test } from 'vitest';
import { FEED, MUTATIONS } from '../data/mutations.ts';
import { DESIGN_MD } from './design-doc.ts';

test('the horde economy and mutation table match the data', () => {
  expect(DESIGN_MD).toContain(`每点人口得 ${FEED.perPop} 尸能；攻破民居得 ${FEED.house} 尸能`);
  const d = MUTATIONS.siege;
  expect(DESIGN_MD).toContain(`有 ${d.ramShare * 100}% 几率派撞城巨尸，\n  每只 ${d.ramCost} 尸能`);
  const table = DESIGN_MD.split('| 变异 | 尸能 | 研究时间 | 效果 |')[1]?.split('\n\n')[0];
  expect(table?.split('\n').slice(2)).toEqual(
    Object.values(MUTATIONS).map((r) => `| ${r.name} | ${r.essence} | ${r.time} 秒 | ${r.tip} |`),
  );
});
