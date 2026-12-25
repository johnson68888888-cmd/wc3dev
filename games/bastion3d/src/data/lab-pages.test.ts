// The lab's menu, its index of names and its shelves agree.
import { expect, test } from 'vitest';
import { LAB_INDEX } from './lab-index.ts';
import { LAB_KEYS, LAB_PAGES, LAB_SIDES } from './lab-pages.ts';
import { EXHIBITS, shelvesOf } from './model-lab.ts';

test('the menu lists every page once, and a link by name finds the page of its exhibit', () => {
  expect(Object.values(LAB_SIDES).flat().sort()).toEqual([...LAB_KEYS].sort());
  const at = (name: string) => LAB_INDEX[name];
  expect(at('拼骨尸犬')).toBe(LAB_PAGES.legion);
  expect(at('断日傀皇·培育')).toBe(LAB_PAGES.legion);
  expect(at('万骸王庭')).toBe(LAB_PAGES.legion);
  expect(at('铸铁守卫')).toBe(LAB_PAGES.human);
  expect(at('指挥中心')).toBe(LAB_PAGES.human);
  expect(at('失控神躯')).toBe(LAB_PAGES.calamity);
  expect(at('潮汐神殿')).toBe(LAB_PAGES.tide);
});
test('the pages of models hold each exhibit once', () => {
  const shelved = (['wild', 'canyon', 'thornwood'] as const).flatMap((p) => shelvesOf(p).flatMap((s) => s.items));
  expect(new Set(shelved).size).toBe(EXHIBITS.length);
  expect(shelved).toHaveLength(EXHIBITS.length);
});
