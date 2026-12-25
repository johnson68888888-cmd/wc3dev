// One row per exhibit. x,z are world metres. Frame = distance, aim height, yaw offset and elevation in radians.
import type { BuildingKey } from './buildings.ts';
import { CANYON_MODELS, CANYON_VIEW, type CanyonModel } from './canyon-lab.ts';
import { LAB_PAGE } from './lab-pages.ts';
import { MAP_SITE, RIM, type SiteKind } from './map-layer.ts';
import { THORNWOOD_MODELS, THORNWOOD_VIEW } from './thornwood-lab.ts';
import type { UnitKey } from './units.ts';
import type { ZRANK, ZTYPE } from './zombies.ts';
export type Exhibit = {
  name: string;
  x: number;
  z: number;
  frame: readonly [number, number, number, number];
} & (
  | { building: BuildingKey; level?: number; progress?: number }
  | { unit: UnitKey }
  | { site: SiteKind; appearance?: 'campfire' | 'wreck' }
  | { enemy: Exclude<keyof typeof ZTYPE, 'boss'>; rank?: Exclude<keyof typeof ZRANK, 'father' | 'none'> }
  | CanyonModel
  | { overview: 'canyon' | 'thornwood' | 'all' | 'city' | 'duel' | 'detail' }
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
const MATCH_SHELVES: Readonly<Record<string, readonly Exhibit[]>> = {
  全景: [{ name: '全景', overview: 'all', x: 0, z: -6, frame: [62, 0, 0.05, 0.86] }],
  英雄与士兵: [
    { name: '觉醒对照', overview: 'detail', x: 0, z: 20, frame: [15.6, 1.7, 0.04, 0.56] },
    { name: '金羽', unit: 'hero', x: -6, z: 20, frame: [5.4, 1.24, 2.95, 0.17] },
    { name: '血刃', unit: 'blademaster', x: -2, z: 20, frame: [5.5, 1.2, 2.94, 0.17] },
    { name: '幽魂锁链', unit: 'lichking', x: 2, z: 20, frame: [7.8, 1.9, 0.42, 0.29] },
    { name: '守卫觉醒', unit: 'iron', x: 6, z: 20, frame: [6.2, 1.3, 0.45, 0.24] },
    { name: '迫击炮手', unit: 'mortar', x: -3, z: 13, frame: [4.6, 0.96, 0.25, 0.14] },
  ],
  主城: [
    { name: '主城对照', overview: 'city', x: 0.5, z: 0.5, frame: [20, 2.7, 0, 0.5] },
    { name: '指挥中心', building: 'cc', level: 1, x: -6.5, z: 0.5, frame: [13.5, 2.73, 0.24, 0.38] },
    { name: '要塞', building: 'cc', level: 2, x: 0.5, z: 0.5, frame: [13.5, 2.73, 0.24, 0.38] },
    { name: '堡垒', building: 'cc', level: 3, x: 7.5, z: 0.5, frame: [13.5, 2.73, 0.24, 0.38] },
  ],
  城防: [
    { name: '满员箭塔', building: 'tower', level: 3, x: -22, z: 15, frame: [12.7, 3.67, 0, 0.62] },
    { name: '投石机', building: 'catapult', x: -17, z: 15, frame: [8, 1.45, 1.25, 0.32] },
    { name: '燃烧投石', building: 'catapult', level: 2, x: -17, z: 8, frame: [9, 1.45, 1.25, 0.36] },
    { name: '岸防重炮', building: 'dock', level: 3, x: 55.5, z: -0.5, frame: [7.6, 1.05, 0.34, 0.52] },
    { name: '城门旗', building: 'gate', x: -22, z: 1.5, frame: [6.2, 1.6, 0.27, 0.27] },
    { name: '城墙破损', building: 'swall', x: -16, z: 1.5, frame: [5.1, 0.49, 0.22, 0.38] },
  ],
  生产与施工: [
    { name: '兵营出训', building: 'barracks', x: 28, z: 1, frame: [8.5, 1.29, 0.16, 0.28] },
    { name: '石砌宅邸', building: 'house', level: 2, x: 37.5, z: 1.5, frame: [6.8, 1.2, 0.39, 0.4] },
    { name: '伐木场', building: 'saw', x: 28.5, z: -7.5, frame: [6.2, 1.07, 0.14, 0.33] },
    { name: '物资仓库', building: 'warehouse', x: 36.5, z: -7.5, frame: [7.6, 1.28, 0.23, 0.38] },
    { name: '渔港泊位', building: 'dock', x: 55.5, z: 5.5, frame: [11, 1.06, 0.24, 0.47] },
    { name: '脚手架', building: 'barracks', progress: 0.51, x: 44.5, z: -7.5, frame: [8, 1.3, 0.47, 0.34] },
  ],
  中立地标: [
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
  尸潮据点: [
    { name: '唤尸骨巫', enemy: 'walker', rank: 'witch', x: 4, z: 13, frame: [5.8, 1.22, -0.47, 0.14] },
    { name: '嚎叫图腾', building: 'totem', x: 13, z: 9, frame: [7.6, 1.77, 0.34, 0.26] },
    { name: '尸坑', building: 'pit', x: 7, z: 9, frame: [6.5, 0.22, 0.43, 0.78] },
    { name: '生长肉茧', building: 'nest', progress: 0.71, x: 19, z: 9, frame: [13.5, 1.9, 0.38, 0.33] },
    { name: '交锋', overview: 'duel', x: 1, z: 11, frame: [13, 1, 0.13, 0.43] },
  ],
  野营与道具: [
    { name: '道具总览', overview: 'detail', x: 0, z: -8, frame: [34, 0.4, 0, 1] },
    { name: '野怪营地', overview: 'detail', x: -7, z: -7, frame: [12, 0.95, 0.04, 0.78] },
    { name: '火堆', overview: 'detail', x: -11, z: -6.2, frame: [3.6, 0.5, 0.19, 0.45] },
    { name: '羊头图腾', overview: 'detail', x: -7, z: -8, frame: [5.5, 1.52, 0.23, 0.21] },
    { name: '血祭坛', overview: 'detail', x: -3, z: -8.65, frame: [6.2, 1, 0.18, 0.42] },
    { name: '掉落物', overview: 'detail', x: 13, z: -8, frame: [8, 0.75, 0.06, 0.3] },
    ...LAB_ROWS.map(({ name, x, z }): Exhibit => ({ name, x, z, overview: 'detail', frame: [7, 0.83, 0.08, 0.33] })),
    { name: '林间草地', overview: 'detail', x: 0, z: 20, frame: [31, 1.7, -2.54, 0.56] },
  ],
};
const MATCH_STANDS = Object.values(MATCH_SHELVES).flat();
export const EXHIBITS: readonly Exhibit[] = [
  ...MATCH_STANDS,
  CANYON_VIEW,
  ...CANYON_MODELS,
  THORNWOOD_VIEW,
  ...THORNWOOD_MODELS,
];
const PAGE_SHELVES: Readonly<Record<string, readonly Exhibit[]>> =
  LAB_PAGE === 'canyon'
    ? domainShelves(CANYON_VIEW, CANYON_MODELS)
    : LAB_PAGE === 'thornwood'
      ? domainShelves(THORNWOOD_VIEW, THORNWOOD_MODELS)
      : MATCH_SHELVES;
function domainShelves(view: Exhibit, models: readonly CanyonModel[]): Record<string, readonly Exhibit[]> {
  const others = models.filter((m) => !('actor' in m || 'landmark' in m));
  return {
    全景: [view],
    首领与守军: models.filter((m) => 'actor' in m),
    地标: models.filter((m) => 'landmark' in m),
    场景与道具: others,
  };
}
/** What this page shows, shelf by shelf. The match's own stands come first in EXHIBITS and keep their number. */
export const SHELVES = Object.entries(PAGE_SHELVES).map(([name, items]) => ({ name, items }));
export const PAGE_EXHIBITS: readonly Exhibit[] = SHELVES.flatMap((s) => s.items);
