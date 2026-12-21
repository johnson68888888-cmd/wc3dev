// Item qualities, white to orange (index = quality number in saves, events, drop odds and the loot beam filter).
// Balance changes go here.

/** name: the colour (settings filter); grade: the quality word in item names; tier: the worst affix tier it rolls
 *  (data/affixes.ts AFFIX_TIERS, 5 worst); affixes = random affixes beside the main one; beam = ground light pillar
 *  colour (RGB) and height m (0: none); sell = gold for selling a level-10 item (× the item-level factor). */
import { t } from '../i18n/t.ts';

export interface QualityDef {
  key: string;
  name: string;
  /** One-word colour on narrow choosers (白 / 绿 …). */
  short: string;
  grade: string;
  tier: number;
  affixes: number;
  beam: readonly [number, number, number];
  beamH: number;
  sell: number;
}
export const QUALITY = [
  {
    key: 'white',
    name: t`白色`,
    short: t`白`,
    grade: t`普通`,
    tier: 5,
    affixes: 0,
    beam: [0.9, 0.88, 0.82],
    beamH: 0,
    sell: 15,
  },
  {
    key: 'green',
    name: t`绿色`,
    short: t`绿`,
    grade: t`优秀`,
    tier: 5,
    affixes: 1,
    beam: [0.08, 1, 0.18],
    beamH: 1.6,
    sell: 30,
  },
  {
    key: 'blue',
    name: t`蓝色`,
    short: t`蓝`,
    grade: t`精良`,
    tier: 4,
    affixes: 2,
    beam: [0.08, 0.34, 1],
    beamH: 4,
    sell: 60,
  },
  {
    key: 'purple',
    name: t`紫色`,
    short: t`紫`,
    grade: t`史诗`,
    tier: 3,
    affixes: 3,
    beam: [0.63, 0.1, 1],
    beamH: 7,
    sell: 120,
  },
  {
    key: 'orange',
    name: t`橙色`,
    short: t`橙`,
    grade: t`传奇`,
    tier: 2,
    affixes: 3,
    beam: [1, 0.38, 0.045],
    beamH: 14,
    sell: 250,
  },
] as const satisfies readonly QualityDef[];
/** Quality numbers by key. */
export const Q = { white: 0, green: 1, blue: 2, purple: 3, orange: 4 } as const;
