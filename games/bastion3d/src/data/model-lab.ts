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
  | { building: BuildingKey; level?: number }
  | { unit: UnitKey }
  | { site: SiteKind }
  | { enemy: Exclude<keyof typeof ZTYPE, 'boss'>; rank?: Exclude<keyof typeof ZRANK, 'father' | 'none'> }
  | { overview: 'all' | 'city' | 'duel' }
);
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
];
