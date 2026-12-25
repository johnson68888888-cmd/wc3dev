// Shared encounter pool. Dimensions are in grid metres after rotating each building to face +Z.

import { ARCANE_TROOPS } from './arcane-hires.ts';
import { CANYON_MODELS, type CanyonModel } from './canyon-lab.ts';
import { COURT_TROOPS } from './court-hires.ts';
import { HALL_POSTS, isHallSite } from './hall-posts.ts';
import type { MapLayer, SiteKind } from './map-layer.ts';
import { SKY_TROOPS } from './sky-hires.ts';
import { THORNWOOD_MODELS } from './thornwood-lab.ts';

export const OUTPOSTS = {
  'mercenary-hall': 'beacon',
  'iron-mine': 'mine',
  'gem-mine': 'mine',
  'lost-fort': 'tower',
  gate: 'beacon',
  'resin-works': 'lumber',
  'warden-lodge': 'beacon',
  'forest-depot': 'mine',
  'court-palace': 'seat',
  'court-temple': 'beacon',
  'court-spring': 'shrine',
  'court-vault': 'cache',
  'court-stele': 'stele',
  'sky-palace': 'seat',
  'sky-hive': 'beacon',
  'sky-shrine': 'beacon',
  'sky-works': 'beacon',
  'sky-vault': 'cache',
  'arcane-palace': 'seat',
  'arcane-college': 'beacon',
  'arcane-altar': 'beacon',
  'arcane-mine': 'mine',
  'arcane-library': 'cache',
  'arcane-portal': 'beacon',
} as const satisfies Record<string, SiteKind>;
export type FrontierSite = keyof typeof OUTPOSTS;
type Landmark = MapLayer['sites'][number];
export function frontierSite(d: Landmark): FrontierSite | undefined {
  const a = d.appearance;
  return a && a !== 'campfire' && a !== 'wreck' ? a : undefined;
}
const woodKeys = new Set(THORNWOOD_MODELS.map((m) => m.model));
export const woodlandModel = (key: string): boolean => woodKeys.has(key);
export const outpostName = (key: FrontierSite): string =>
  isHallSite(key) ? HALL_POSTS[key].name : fieldModel(key).name;
const FRONTIER_MODELS = new Map([...CANYON_MODELS, ...THORNWOOD_MODELS].map((m) => [m.model, m]));
export function fieldModel(key: string): CanyonModel {
  const model = FRONTIER_MODELS.get(key);
  if (!model) throw Error(`Unknown field model ${key}`);
  return model;
}
type Prop = 'caravan-yak' | 'cart' | 'rails' | 'ore' | 'supplies' | 'wagon' | 'antler-stone';
type Part = readonly [key: Prop, dx: number, dz: number, halfX: number, halfZ: number];
/** How much greater the houses of the canyon and the grove stand than their exhibits in the lab, which were made to a
 *  man's measure: eight or nine metres across as everyone's workshops are, and twelve for each power's great house. */
export const HOUSE_SIZE: Partial<Record<FrontierSite, number>> = {
  'iron-mine': 1.6,
  'gem-mine': 1.6,
  'mercenary-hall': 1.55,
  'lost-fort': 1.8,
  'resin-works': 1.45,
  'warden-lodge': 2,
  'forest-depot': 1.4,
};
/** What stands about a house: metres right and ahead of its middle, and the ground it bars. */
export const SITE_PARTS: Record<FrontierSite, readonly Part[]> = {
  'iron-mine': [
    ['rails', 0, 9, -1, -1],
    ['cart', 0, 8.5, 0, 1],
    ['ore', 5.6, 5.4, 1, 1],
  ],
  'mercenary-hall': [['supplies', -6.4, 4, 1, 1]],
  'lost-fort': [['wagon', -8.8, 5, 1, 2]],
  'gem-mine': [],
  gate: [],
  'resin-works': [],
  'warden-lodge': [['antler-stone', 9.5, 3, 1, 1]],
  'forest-depot': [['caravan-yak', -7, 2.5, 1, 1]],
  'court-palace': [],
  'court-temple': [],
  'court-spring': [],
  'court-vault': [],
  'court-stele': [],
  'sky-palace': [],
  'sky-hive': [],
  'sky-shrine': [],
  'sky-works': [],
  'sky-vault': [],
  'arcane-palace': [],
  'arcane-college': [],
  'arcane-altar': [],
  'arcane-mine': [],
  'arcane-library': [],
  'arcane-portal': [],
};
export const WILDLIFE = {
  wolf: { rank: 11, tier: 0, hp: 185, count: 3, height: 1.14, range: 1.6 },
  bear: { rank: 12, tier: 1, hp: 1050, count: 1, height: 1.95, range: 1.85 },
  ogre: { rank: 13, tier: 1, hp: 1300, count: 1, height: 2.92, range: 2.42 },
  'stone-warden': { rank: 14, tier: 2, hp: 2200, count: 1, height: 3.1, range: 2.65 },
  'tomb-oak': { rank: 16, tier: 2, hp: 2400, count: 1, height: 4.42, range: 2.55 },
  'tusk-boar': { rank: 17, tier: 1, hp: 520, count: 2, height: 1.94, range: 2.15 },
  'web-spider': { rank: 18, tier: 0, hp: 245, count: 2, height: 1.74, range: 1.6 },
  'iron-stag-beetle': { rank: 19, tier: 1, hp: 950, count: 1, height: 1.66, range: 2.4 },
} as const;
export const WILD_RANK = {
  wolf: WILDLIFE.wolf.rank,
  bear: WILDLIFE.bear.rank,
  ogre: WILDLIFE.ogre.rank,
  stone: WILDLIFE['stone-warden'].rank,
  oak: WILDLIFE['tomb-oak'].rank,
  boar: WILDLIFE['tusk-boar'].rank,
  spider: WILDLIFE['web-spider'].rank,
  beetle: WILDLIFE['iron-stag-beetle'].rank,
} as const;
export type Wildlife = keyof typeof WILDLIFE;

const ranks: (Wildlife | undefined)[] = [];
for (const key of Object.keys(WILDLIFE) as Wildlife[]) ranks[WILDLIFE[key].rank] = key;
export const wildKind = (rank: number): Wildlife | undefined => ranks[rank];

export const DWARVES = ['hammer-guard', 'dwarf-gunner', 'dwarf-mortar'] as const;
export const WARDENS = ['woodland-pikeman', 'net-hunter', 'ivory-priestess'] as const;
/** Hirelings with a figure among the field's own; the court brings its bodies along (tide/view.ts). */
export type FieldHire = (typeof DWARVES)[number] | (typeof WARDENS)[number];
export const HIRES = [...DWARVES, ...WARDENS, ...COURT_TROOPS, ...SKY_TROOPS, ...ARCANE_TROOPS] as const;
export const RECRUITS: Partial<Record<FrontierSite, readonly Hire[]>> = {
  'mercenary-hall': DWARVES,
  'warden-lodge': WARDENS,
  'court-temple': COURT_TROOPS,
  'sky-hive': SKY_TROOPS,
  'arcane-college': ARCANE_TROOPS,
};
export type Hire = (typeof HIRES)[number];
export function isHire(key: string): key is Hire {
  return HIRES.includes(key as Hire);
}
export const isMortar = (key: string): boolean => key === 'mortar' || key === 'dwarf-mortar';
