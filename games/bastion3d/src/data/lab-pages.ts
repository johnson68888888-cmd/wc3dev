// The review lab is built as several HTML files: one page with every model passes the longest string Node can hold.
// Each page carries the models it shows; the rest are replaced at build time by one small building.
import { CANYON_MODELS } from './canyon-lab.ts';
import { THORNWOOD_MODELS } from './thornwood-lab.ts';

export const LAB_PAGES = {
  base: '建筑与部队',
  canyon: '铁血峡谷',
  thornwood: '荆棘古林',
  legion: '尸潮军团',
  heroes: '英雄技能',
  tide: '沉没王庭',
  sky: '苍穹机械神庭',
  calamity: '五大灾厄',
  arcane: '万象奥庭',
} as const;
export type LabPage = keyof typeof LAB_PAGES;
export const LAB_KEYS = Object.keys(LAB_PAGES) as LabPage[];
/** The pages by whose side they show, as the lab's menu and its index list them. */
export const LAB_SIDES: Readonly<Record<string, readonly LabPage[]>> = {
  我方: ['base', 'heroes'],
  尸潮: ['legion', 'calamity'],
  中立: ['canyon', 'thornwood', 'tide', 'sky', 'arcane'],
};

const env = (import.meta as { env?: { VITE_LAB_PAGE?: LabPage } }).env;
/** The page this build shows. */
export const LAB_PAGE: LabPage = env?.VITE_LAB_PAGE ?? 'base';

/** Drawn in place of the buildings a page leaves out. */
const STAND_IN = 'oil';
/** The buildings a match page still shows: its command centre, and the three posts the legion's sites replace. */
const STANDING = ['cc', STAND_IN, 'nest', 'pool', 'pit'];
const FOLDERS: Partial<Record<LabPage, string>> = {
  canyon: 'assets/canyon',
  thornwood: 'assets/thornwood|dev/thornwood',
  legion: 'assets/legion',
  tide: 'assets/tide',
  sky: 'assets/sky',
  calamity: 'assets/calamity',
  arcane: 'assets/arcane',
};
/** A real match runs behind these pages, and its horde sends out its helpers. */
const MATCHES: readonly LabPage[] = ['heroes', 'tide', 'sky', 'calamity', 'arcane'];
const ORIGINALS: Partial<Record<LabPage, readonly { model: string }[]>> = {
  canyon: CANYON_MODELS,
  thornwood: THORNWOOD_MODELS,
};

function shown(page: LabPage, file: string, name: string): boolean {
  if (file.includes('/dev/neutral-originals/')) return !!ORIGINALS[page]?.some((m) => m.model === name);
  if (file.includes('/assets/buildings/')) return page === 'base' || STANDING.includes(name);
  // what an effect throws or raises is lent across the factions, and is small
  if (file.includes('/props/')) return true;
  if (MATCHES.includes(page) && /\/assets\/legion\/H\d/.test(file)) return true;
  const owner = LAB_KEYS.find((k) => FOLDERS[k] && new RegExp(`/(${FOLDERS[k]})/`).test(file));
  return !owner || owner === page;
}

/** The model or `.lod` file `page` carries where the game asks for `file` (absolute, forward slashes). */
export function labFile(page: LabPage, file: string): string {
  const [, root, name, kind] = /^(.*\/src)\/.*?([^/]+)\.(glb|lod)$/.exec(file) ?? [];
  if (!root || shown(page, file, name)) return file;
  return `${root}/assets/buildings/${STAND_IN}.${kind}`;
}
