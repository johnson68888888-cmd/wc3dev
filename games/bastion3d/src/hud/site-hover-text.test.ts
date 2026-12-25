// Vitest: a landmark's tip names the landmark, tells whose it is and what it brings.
import { expect, it } from 'vitest';
import { SITE_BONUS } from '../data/site-bonus.ts';
import { siteHoverText } from './site-hover-text.ts';

it('names a hall, its holder and its reward', () => {
  const hive = { id: 'hive', kind: 'beacon', appearance: 'sky-hive', at: [0, 0] } as const;
  expect(siteHoverText('机兵巢', hive, false)).toEqual({
    title: '机兵巢',
    lines: ['尚未占领', SITE_BONUS['sky-hive']],
  });
  expect(siteHoverText('机兵巢', hive, true).lines?.[0]).toBe('我方占领');
});
it('a treasure is opened, not held, and a plain mine has no extra line', () => {
  expect(siteHoverText('宝藏', { id: 'c', kind: 'cache', at: [0, 0] }, true).lines).toEqual(['已打开']);
  expect(siteHoverText('金矿', { id: 'm', kind: 'mine', at: [0, 0] }, false).lines).toEqual(['尚未占领']);
});
