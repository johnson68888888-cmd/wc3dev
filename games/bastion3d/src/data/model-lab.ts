// One row per exhibit. x,z are world metres. Frame = distance, aim height, yaw offset and elevation in radians.
import type { BuildingKey } from './buildings.ts';
import { CANYON_MODELS, CANYON_VIEW, type CanyonModel } from './canyon-lab.ts';
import { MAP_SITE, RIM, type SiteKind } from './map-layer.ts';
import { THORNWOOD_MODELS, THORNWOOD_VIEW } from './thornwood-lab.ts';
export type Exhibit = {
  name: string;
  x: number;
  z: number;
  frame: readonly [number, number, number, number];
} & (
  | { building: BuildingKey }
  | { site: SiteKind; appearance?: 'campfire' | 'wreck' }
  | CanyonModel
  | { overview: 'canyon' | 'thornwood' | 'all' | 'detail' }
);
export const LAB_ROWS = [
  { name: '草木', x: -11, z: -13, items: ['sedge', 'meadow', 'fern', 'briar'], spacing: 1.26, size: 1.15 },
  {
    name: '石块',
    x: -4,
    z: -13,
    items: ['scree', 'pebble', 'granite', 'schist', 'basalt', 'lavaBomb'],
    spacing: 1.24,
    size: 1.08,
  },
  {
    name: '投射物',
    x: 4,
    z: -13,
    items: ['fieldArrow', 'siegeBolt', 'siegeStone', 'acidGlob', 'frostDart'],
    spacing: 1.3,
    size: 1.72,
  },
  {
    name: '觉醒饰件',
    x: 12,
    z: -13,
    items: ['bloodBlade', 'goldFeather', 'iceShard', 'oathCrystal'],
    spacing: 1.24,
    size: 1.48,
  },
  { name: '寒冰与坟土', x: 20, z: -13, items: ['iceSpire', 'iceThicket', 'graveSod'], spacing: 1.9, size: 1.6 },
] as const;
const WILD_SHELVES: Readonly<Record<string, readonly Exhibit[]>> = {
  全景: [{ name: '全景', overview: 'all', x: 0, z: -19, frame: [44, 0, 0.05, 0.7] }],
  中立建筑: [
    { name: '雇佣兵营', building: 'mercenaryCamp', x: -19.5, z: -21.5, frame: [10.8, 2, 0.16, 0.38] },
    { name: '首领祭坛', building: 'lordAltar', x: -19.5, z: -33.5, frame: [15.2, 3, 0.16, 0.36] },
    ...RIM.kinds.map(
      (site, i): Exhibit => ({
        name: MAP_SITE[site].name,
        site,
        x: ((i % 4) - 1.5) * 6,
        z: -19 - Math.floor(i / 4) * 7,
        frame:
          site === 'cache'
            ? [5.7, 0.95, 0.3, 0.4]
            : site === 'tower' || site === 'beacon' || site === 'shrine'
              ? [14, 2.86, 0.3, 0.34]
              : [10.8, 1.85, 0.32, 0.45],
      }),
    ),
    { name: '营火', site: 'shrine', appearance: 'campfire', x: 7.5, z: -26, frame: [7.4, 1.45, 0.2, 0.38] },
    { name: '沉船', site: 'cache', appearance: 'wreck', x: 13.5, z: -26, frame: [10, 1.88, 0.16, 0.42] },
  ],
  野怪营地: [
    { name: '野怪营地', overview: 'detail', x: -7, z: -7, frame: [12, 0.95, 0.04, 0.78] },
    { name: '火堆', overview: 'detail', x: -11, z: -6.2, frame: [3.6, 0.5, 0.19, 0.45] },
    { name: '羊头图腾', overview: 'detail', x: -7, z: -8, frame: [5.5, 1.52, 0.23, 0.21] },
    { name: '血祭坛', overview: 'detail', x: -3, z: -8.65, frame: [6.2, 1, 0.18, 0.42] },
  ],
  道具与草木: [
    { name: '道具总览', overview: 'detail', x: 0, z: -8, frame: [34, 0.4, 0, 1] },
    { name: '掉落物', overview: 'detail', x: 13, z: -8, frame: [8, 0.75, 0.06, 0.3] },
    ...LAB_ROWS.map(({ name, x, z }): Exhibit => ({ name, x, z, overview: 'detail', frame: [7, 0.83, 0.08, 0.33] })),
    { name: '林间草地', overview: 'detail', x: 0, z: 20, frame: [31, 1.7, -2.54, 0.56] },
  ],
};
const WILD_STANDS = Object.values(WILD_SHELVES).flat();
export const EXHIBITS: readonly Exhibit[] = [
  ...WILD_STANDS,
  CANYON_VIEW,
  ...CANYON_MODELS,
  THORNWOOD_VIEW,
  ...THORNWOOD_MODELS,
];
function domainShelves(view: Exhibit, models: readonly CanyonModel[]): Record<string, readonly Exhibit[]> {
  const others = models.filter((m) => !('actor' in m || 'landmark' in m));
  return {
    全景: [view],
    首领与守军: models.filter((m) => 'actor' in m),
    地标: models.filter((m) => 'landmark' in m),
    场景与道具: others,
  };
}
export type ModelPage = 'wild' | 'canyon' | 'thornwood';
/** What a page of models shows, shelf by shelf. */
export function shelvesOf(page: ModelPage): { name: string; items: readonly Exhibit[] }[] {
  const rows =
    page === 'canyon'
      ? domainShelves(CANYON_VIEW, CANYON_MODELS)
      : page === 'thornwood'
        ? domainShelves(THORNWOOD_VIEW, THORNWOOD_MODELS)
        : WILD_SHELVES;
  return Object.entries(rows).map(([name, items]) => ({ name, items }));
}
