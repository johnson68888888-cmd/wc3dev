// Every player-facing key has English with the same slots, nothing unused stays, and the letters fit the fonts.
import { tr, useLang } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { BUILD_GROUPS, FAVORITES_TAB } from '../data/build-tabs.ts';
import { HEROES } from '../data/hero.ts';
import { HOST } from '../data/legion.ts';
import tracks from '../data/legion-tracks.json';
import { skillBody } from '../hud/skill-text.ts';
import { EN } from './en/index.ts';
import { textFiles } from './text-files.ts';

const used = new Set(textFiles().flatMap((f) => f.keys));
/** Chinese ids shown through tr(): talent names and build tab names. */
const ids = new Set<string>([
  ...Object.values(HEROES).flatMap((h) => h.talents.flatMap((tier) => tier.picks.map((p) => p.name))),
  ...HOST.map((u) => u.name),
  ...tracks.flatMap((u) => [
    u.title,
    ...(u.passive ? [u.passive.name, u.passive.text] : []),
    ...u.moves.flatMap(({ skill }) => ('text' in skill && skill.text ? [skill.name, skill.text] : [skill.name])),
  ]),
  ...Object.keys(BUILD_GROUPS),
  FAVORITES_TAB,
]);
const slots = (s: string): string =>
  [...s.matchAll(/\{\d+\}/g)]
    .map((m) => m[0])
    .sort()
    .join('');

test('every t`…` key and every id has English', () => {
  expect([...used, ...ids].filter((k) => EN[k] === undefined)).toEqual([]);
});

test('the English tables hold only keys the source uses', () => {
  expect(Object.keys(EN).filter((k) => !used.has(k) && !ids.has(k))).toEqual([]);
});

test('each English entry fills the same slots as its key', () => {
  expect(Object.entries(EN).filter(([k, v]) => slots(k) !== slots(v))).toEqual([]);
});

test('English is plain ASCII (· × → … aside): the shipped title and number fonts cover nothing more', () => {
  expect(Object.values(EN).filter((v) => /[^\x20-\x7e\n·×→…]/.test(v))).toEqual([]);
});

test('text built in English carries no Chinese', () => {
  useLang('en');
  const text = [skillBody('aura'), skillBody('pierce'), tr(FAVORITES_TAB)];
  useLang('zh');
  expect(text.filter((s) => /[\u3400-\u9fff]/.test(s) || s.startsWith('Passive'))).toEqual([]);
});
