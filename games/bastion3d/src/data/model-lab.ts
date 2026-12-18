// One row per exhibit. x,z are world metres. Frame = distance, aim height, yaw offset and elevation in radians.
import type { BuildingKey } from './buildings.ts';
import { MAP_SITE, type SiteKind } from './map-layer.ts';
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
  | { site: SiteKind }
  | { enemy: Exclude<keyof typeof ZTYPE, 'boss'>; rank?: Exclude<keyof typeof ZRANK, 'father' | 'none'> }
  | { overview: 'all' | 'city' | 'duel' | 'detail' }
);
export const LAB_ROWS = [
  { name: '草木', x: -11, z: -13, items: ['sedge', 'meadow', 'fern', 'briar'], spacing: 1.26, size: 1.15 },
  { name: '石块', x: -4, z: -13, items: ['scree', 'pebble', 'granite', 'schist'], spacing: 1.24, size: 1.08 },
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
] as const;
const sites: SiteKind[] = ['mine', 'lumber', 'tower', 'beacon', 'shrine', 'trap', 'cache'];
export const EXHIBITS: readonly Exhibit[] = [
  { name: '全景', overview: 'all', x: 0, z: -6, frame: [62, 0, 0.05, 0.86] },
  { name: '主城对照', overview: 'city', x: 0.5, z: 0.5, frame: [20, 2.7, 0, 0.5] },
  { name: '指挥中心', building: 'cc', level: 1, x: -6.5, z: 0.5, frame: [13.5, 2.73, 0.24, 0.38] },
  { name: '要塞', building: 'cc', level: 2, x: 0.5, z: 0.5, frame: [13.5, 2.73, 0.24, 0.38] },
  { name: '堡垒', building: 'cc', level: 3, x: 7.5, z: 0.5, frame: [13.5, 2.73, 0.24, 0.38] },
  { name: '迫击炮手', unit: 'mortar', x: -3, z: 13, frame: [4.6, 0.96, 0.25, 0.14] },
  { name: '唤尸骨巫', enemy: 'walker', rank: 'witch', x: 4, z: 13, frame: [5.8, 1.22, -0.47, 0.14] },
  { name: '嚎叫图腾', building: 'totem', x: -10, z: 9, frame: [7.6, 1.77, 0.34, 0.26] },
  { name: '尸坑', building: 'pit', x: 7, z: 9, frame: [6.5, 0.22, 0.43, 0.78] },
  { name: '交锋', overview: 'duel', x: 1, z: 11, frame: [13, 1, 0.13, 0.43] },
  ...sites.map(
    (site, i): Exhibit => ({
      name: MAP_SITE[site].name,
      site,
      x: ((i % 4) - 1.5) * 6,
      z: -19 - Math.floor(i / 4) * 7,
      frame:
        site === 'cache'
          ? [4, 0.6, 0.3, 0.4]
          : site === 'tower' || site === 'beacon' || site === 'shrine'
            ? [12.4, 2.28, 0.3, 0.34]
            : [9, 1.35, 0.32, 0.45],
    }),
  ),
  { name: '投石机', building: 'catapult', x: -17, z: 15, frame: [8, 1.45, 1.25, 0.32] },
  { name: '新模型', overview: 'detail', x: 0, z: -8, frame: [34, 0.4, 0, 1] },
  { name: '野怪营地', overview: 'detail', x: -7, z: -7, frame: [12, 0.95, 0.04, 0.78] },
  { name: '火堆', overview: 'detail', x: -11, z: -6.2, frame: [3.6, 0.5, 0.19, 0.45] },
  { name: '羊头图腾', overview: 'detail', x: -7, z: -8, frame: [5.5, 1.52, 0.23, 0.21] },
  { name: '血祭坛', overview: 'detail', x: -3, z: -8.65, frame: [6.2, 1, 0.18, 0.42] },
  { name: '施工对照', overview: 'detail', x: 7, z: -7, frame: [14.4, 1.1, 0.04, 0.83] },
  { name: '城门旗', building: 'gate', x: 2, z: -7, frame: [6.2, 1.6, 0.27, 0.27] },
  { name: '脚手架', building: 'barracks', progress: 0.51, x: 7, z: -7, frame: [8, 1.3, 0.47, 0.34] },
  { name: '生长肉茧', building: 'nest', progress: 0.71, x: 12, z: -7, frame: [6.4, 1, 0.38, 0.29] },
  ...LAB_ROWS.map(({ name, x, z }): Exhibit => ({ name, x, z, overview: 'detail', frame: [7, 0.83, 0.08, 0.33] })),
  { name: '掉落物', overview: 'detail', x: 0, z: 7, frame: [8, 0.75, 0.06, 0.3] },
  { name: '觉醒对照', overview: 'detail', x: 0, z: 20, frame: [12.3, 1.7, 0.04, 0.27] },
  { name: '金羽', unit: 'hero', x: -4, z: 20, frame: [5.4, 1.24, 2.95, 0.17] },
  { name: '血刃', unit: 'blademaster', x: 0, z: 20, frame: [5.5, 1.2, 2.94, 0.17] },
  { name: '幽魂锁链', unit: 'lichking', x: 4, z: 20, frame: [7.8, 1.9, 0.42, 0.29] },
  { name: '石砌宅邸', building: 'house', level: 2, x: -11, z: 16, frame: [6.8, 1.2, 0.39, 0.4] },
  { name: '燃烧投石', building: 'catapult', level: 2, x: 11, z: 16, frame: [9, 1.45, -1.26, 0.36] },
  { name: '林间草地', overview: 'detail', x: 0, z: 20, frame: [31, 1.7, -2.54, 0.56] },
];
