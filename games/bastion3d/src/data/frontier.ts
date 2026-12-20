// Shared encounter pool. Dimensions are in grid metres after rotating each building to face +Z.

import { CANYON_MODELS, type CanyonModel } from './canyon-lab.ts';
import type { MapLayer, SiteKind } from './map-layer.ts';

export const OUTPOSTS = {
  'mercenary-hall': 'beacon',
  'iron-mine': 'mine',
  'gem-mine': 'mine',
  'lost-fort': 'tower',
  gate: 'beacon',
} as const satisfies Record<string, SiteKind>;
export type FrontierSite = keyof typeof OUTPOSTS;
type Landmark = MapLayer['sites'][number];
export function frontierSite(d: Landmark): FrontierSite | undefined {
  const a = d.appearance;
  return a && a !== 'campfire' && a !== 'wreck' ? a : undefined;
}
const FRONTIER_MODELS = new Map(CANYON_MODELS.map((m) => [m.model, m]));
export function fieldModel(key: string): CanyonModel {
  const model = FRONTIER_MODELS.get(key);
  if (!model) throw Error(`Unknown field model ${key}`);
  return model;
}
type Prop = 'cart' | 'rails' | 'ore' | 'supplies' | 'bridge' | 'cliff' | 'wagon';
type Part = readonly [key: Prop, dx: number, dz: number, halfX: number, halfZ: number];
export const SITE_PARTS: Record<FrontierSite, readonly Part[]> = {
  'iron-mine': [
    ['rails', 0, 5.65, -1, -1],
    ['cart', 0, 5.32, 0, 1],
    ['ore', 2.7, 3.9, 1, 1],
    ['cliff', -8.5, -1, 4, 1],
    ['bridge', -8.5, 5, 3, 2],
  ],
  'mercenary-hall': [['supplies', -4.65, 3, 1, 1]],
  'lost-fort': [['wagon', -4.75, 6.3, 1, 2]],
  'gem-mine': [],
  gate: [],
};
export const WILDLIFE = {
  wolf: { rank: 11, tier: 0, hp: 185, count: 3, height: 1.14, range: 1.6 },
  bear: { rank: 12, tier: 1, hp: 1050, count: 1, height: 1.95, range: 1.85 },
  ogre: { rank: 13, tier: 1, hp: 1300, count: 1, height: 2.92, range: 2.42 },
  'stone-warden': { rank: 14, tier: 2, hp: 2200, count: 1, height: 3.1, range: 2.65 },
} as const;
export type Wildlife = keyof typeof WILDLIFE;

const ranks: (Wildlife | undefined)[] = [];
for (const key of Object.keys(WILDLIFE) as Wildlife[]) ranks[WILDLIFE[key].rank] = key;
export const wildKind = (rank: number): Wildlife | undefined => ranks[rank];

export const HIRES = ['hammer-guard', 'dwarf-gunner', 'dwarf-mortar'] as const;
export type Hire = (typeof HIRES)[number];
export function isHire(key: string): key is Hire {
  return HIRES.includes(key as Hire);
}
export const isMortar = (key: string): boolean => key === 'mortar' || key === 'dwarf-mortar';
