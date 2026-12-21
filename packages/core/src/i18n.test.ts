// t`…` returns its Chinese source, or the active table's entry with slots refilled in the entry's order.
import { afterEach, expect, test } from 'vitest';
import { addTable, t, textKey, tr, useLang } from './i18n.ts';

afterEach(() => useLang('zh'));

test('Chinese is the source: t returns the text as written', () => {
  const n = 3;
  expect(t`第${n}波`).toBe('第3波');
  expect(t`开始战役`).toBe('开始战役');
});

test('the key joins the pieces with numbered slots', () => {
  expect(textKey(['第', '波（', '）'])).toBe('第{0}波（{1}）');
});

test('another language looks the key up, may reorder slots and falls back to the source', () => {
  addTable('en', { '第{0}波': 'Wave {0}', '{0}的{1}': '{1} of {0}', 常用: 'Favourites' });
  useLang('en');
  const n = 7;
  expect(t`第${n}波`).toBe('Wave 7');
  expect(t`${'城'}的${'墙'}`).toBe('墙 of 城');
  expect(t`没有译文`).toBe('没有译文');
  expect(tr('常用')).toBe('Favourites');
  useLang('zh');
  expect(tr('常用')).toBe('常用');
});
