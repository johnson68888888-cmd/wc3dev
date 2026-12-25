// Every model is on one lab page, and a page's replacements exist on disk.
import { existsSync, globSync } from 'node:fs';
import { expect, test } from 'vitest';
import { LAB_INDEX } from './lab-index.ts';
import { LAB_KEYS, LAB_PAGES, LAB_SIDES, labFile } from './lab-pages.ts';
import { EXHIBITS, SHELVES } from './model-lab.ts';

const root = new URL('../', import.meta.url);
const files = globSync('**/*.{glb,lod}', { cwd: root }).map((f) => `/x/src/${f.replaceAll('\\', '/')}`);

test('each model is carried by at least one page, and what stands in for the others is real', () => {
  expect(files.length).toBeGreaterThan(150);
  const lost = files.filter((f) => !LAB_KEYS.some((page) => labFile(page, f) === f));
  expect(lost).toEqual([]);
  for (const page of LAB_KEYS)
    for (const f of new Set(files.map((x) => labFile(page, x))))
      expect(existsSync(new URL(f.slice('/x/src/'.length), root)), f).toBe(true);
});

test('a page leaves out the other collections and keeps the common models', () => {
  const at = (page: (typeof LAB_KEYS)[number], f: string) => labFile(page, `/x/src/${f}`).endsWith(f);
  expect(LAB_KEYS.filter((p) => at(p, 'assets/legion/F01.glb'))).toEqual(['legion']);
  expect(LAB_KEYS.filter((p) => at(p, 'assets/legion/H03.glb'))).toEqual([
    'legion',
    'heroes',
    'tide',
    'sky',
    'calamity',
    'arcane',
  ]);
  expect(LAB_KEYS.filter((p) => at(p, 'assets/canyon/caldera.glb'))).toEqual(['canyon']);
  expect(LAB_KEYS.filter((p) => at(p, 'dev/neutral-originals/crown-stag.glb'))).toEqual(['thornwood']);
  // the legion throws the forest's bile, bark and shards
  expect(LAB_KEYS.filter((p) => at(p, 'dev/thornwood/props/venom-clot.glb'))).toEqual(LAB_KEYS);
  expect(LAB_KEYS.filter((p) => at(p, 'assets/sky/props/crustSlab.glb'))).toEqual(LAB_KEYS);
  expect(LAB_KEYS.filter((p) => at(p, 'assets/models/champion.glb'))).toEqual(LAB_KEYS);
});

test('the menu lists every page once, and a link by name finds the page of its exhibit', () => {
  expect(Object.values(LAB_SIDES).flat().sort()).toEqual([...LAB_KEYS].sort());
  const at = (name: string) => LAB_INDEX[name];
  expect(at('拼骨尸犬')).toBe(LAB_PAGES.legion);
  expect(at('断日傀皇·培育')).toBe(LAB_PAGES.legion);
  expect(at('失控神躯')).toBe(LAB_PAGES.calamity);
  expect(at('潮汐神殿')).toBe(LAB_PAGES.tide);
  // what the first page shows itself must not send its links elsewhere
  for (const a of SHELVES.flatMap((s) => s.items)) expect(at(a.name), a.name).toBeUndefined();
});
test('the shelves of the first page hold each of its exhibits once', () => {
  const shelved = SHELVES.flatMap((s) => s.items);
  expect(new Set(shelved).size).toBe(shelved.length);
  expect(EXHIBITS.slice(0, shelved.length)).toEqual(shelved);
});
