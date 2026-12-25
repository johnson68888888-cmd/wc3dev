// Command card slots: the build menu fits every build-bar building plus back, and building pages pack rows cleanly.
import { expect, test } from 'vitest';
import {
  BUILD_GROUPS,
  BUILD_LIMIT,
  BUILD_TABS,
  buildTabs,
  DEFAULT_FAVORITES,
  nextBuildTab,
  validFavorites,
} from '../data/build-tabs.ts';
import { BDEF, BUILD_ORDER } from '../data/buildings.ts';
import { HIRES } from '../data/frontier.ts';
import { LORD_UNITS } from '../data/lords.ts';
import { type CardCmd, cardSlots, packCard } from './card-cmd.ts';

const cmd = (act: string): CardCmd => ({ act, icon: 'build', name: act, key: '', tip: '', run: () => {} });

test('cardSlots: at least 4 × 4, grows by rows so every command plus the last slot fits', () => {
  expect(cardSlots(0)).toBe(16);
  expect(cardSlots(15)).toBe(16);
  expect(cardSlots(16)).toBe(20);
  expect(cardSlots(BUILD_LIMIT)).toBe(16);
  for (const page of Object.values(BUILD_GROUPS)) expect(page.length).toBeLessThanOrEqual(BUILD_LIMIT);
});

test('every mercenary of the largest map and every lord fit the dense card beside its other buttons', () => {
  // five rows of five (card.css `.dense`): repair and demolish too, and no last slot of its own
  expect(cardSlots(HIRES.length + 1)).toBeLessThanOrEqual(25);
  expect(cardSlots(LORD_UNITS.length + 1)).toBeLessThanOrEqual(25);
});

test('build tabs omit empty categories and favorites reject malformed saves', () => {
  expect(BUILD_TABS).toEqual(['经济', '军事', '防御', '辅助', '奇迹', '机械', '电力', '奥术', '常用']);
  expect(buildTabs(false, false)).toEqual(['经济', '军事', '防御', '辅助', '奇迹', '常用']);
  expect(Object.values(BUILD_GROUPS).flat().sort()).toEqual([...BUILD_ORDER].sort());
  expect(BUILD_GROUPS.防御).toEqual(['wall', 'swall', 'tower', 'ballista', 'catapult', 'lookout', 'frost', 'gate']);
  expect(DEFAULT_FAVORITES).toEqual([...BUILD_ORDER.slice(0, 10), 'frost', 'gate']);
  expect(validFavorites(DEFAULT_FAVORITES)).toBe(true);
  expect(validFavorites([])).toBe(true);
  expect(validFavorites(['cc'])).toBe(false);
  expect(validFavorites(['wall', 'wall'])).toBe(false);
});

test('packCard: six barracks units use two rows, non-training start at slot 0', () => {
  const train = BDEF.barracks.trains.map((k) => cmd(k));
  expect(train).toHaveLength(6);
  const barracks = packCard(train, [false, null, cmd('demolish')]);
  expect(barracks.map((c) => c?.act)).toEqual([
    'ranger',
    'sniper',
    'guardsman',
    'firebearer',
    'priest',
    'mortar',
    undefined,
    undefined,
    'demolish',
  ]);
  const tower = packCard([], [false, cmd('upgrade'), null, cmd('demolish')]);
  expect(tower.map((c) => c?.act)).toEqual(['upgrade', 'demolish']);
  const partial = packCard([cmd('a'), cmd('b')], [cmd('demolish')]);
  expect(partial.map((c) => c?.act ?? null)).toEqual(['a', 'b', null, null, 'demolish']);
});

test('a page with fourteen actions keeps both utility buttons in its fourth row', () => {
  const top = Array.from({ length: 14 }, () => cmd('train'));
  const buttons = packCard(top, [cmd('repair'), cmd('demolish')]);
  expect(buttons).toHaveLength(16);
  expect(buttons.at(-1)?.act).toBe('demolish');
});
test('nextBuildTab cycles forward and backward across BUILD_TABS', () => {
  expect(nextBuildTab('常用', 1, BUILD_TABS)).toBe('经济');
  expect(nextBuildTab('经济', 1, BUILD_TABS)).toBe('军事');
  expect(nextBuildTab('军事', -1, BUILD_TABS)).toBe('经济');
  expect(nextBuildTab('经济', -1, BUILD_TABS)).toBe('常用');
});
