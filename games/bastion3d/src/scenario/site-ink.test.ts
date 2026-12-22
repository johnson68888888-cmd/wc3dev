// Every configured landmark must have a usable name in the offline brush subset.
import { expect, test } from 'vitest';
import outlines from '../assets/fonts/landmarks.txt?raw';
import { type FrontierSite, OUTPOSTS, outpostName } from '../data/frontier.ts';
import { MAP_LOOK, MAP_SITE, RIM } from '../data/map-layer.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { EN } from '../i18n/en/index.ts';
import { siteInk } from './site-ink.ts';

test('the brush subset covers all random landmarks and authored names', () => {
  const paths: Record<string, number[][][]> = JSON.parse(outlines);
  const names = new Set<string>(RIM.kinds.map((kind) => MAP_SITE[kind].name));
  for (const p of MAP_PRESETS) for (const site of p.layer.sites) names.add(site.name ?? MAP_SITE[site.kind].name);
  for (const key of Object.keys(OUTPOSTS)) names.add(outpostName(key as FrontierSite));
  for (const name of names)
    for (const char of name) expect(paths[char]?.length, `${name} / ${char}`).toBeGreaterThan(0);
  // English names are lettered in capitals; spaces are advances
  for (const name of names)
    for (const char of (EN[name] ?? '').toUpperCase().replaceAll(' ', ''))
      expect(paths[char]?.length, `${EN[name]} / ${char}`).toBeGreaterThan(0);
});

test('unexplored sites and opened caches have no label', () => {
  for (const held of [true, false]) expect(siteInk(false, false, held)).toBe(0);
  expect(siteInk(true, true, false)).toBe(MAP_LOOK.label.silver);
  expect(siteInk(true, true, true)).toBe(0);
});

test('capture and loss use the current owner, including on a loaded map', () => {
  expect(siteInk(true, false, false)).toBe(MAP_LOOK.label.silver);
  expect(siteInk(true, false, true)).toBe(MAP_LOOK.label.gold);
  expect(siteInk(true, false, false)).toBe(MAP_LOOK.label.silver);
});
