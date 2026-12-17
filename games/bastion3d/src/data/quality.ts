// Item qualities, white to orange (index = quality number in saves, events, drop odds and the loot beam filter).
// Balance changes go here.

/** name: the colour (settings filter); grade: the quality word in item names; mult scales every affix; affixes =
 *  random affixes beside the main one; beam = ground light pillar colour (RGB) and height m (0: none); sell = gold
 *  for selling a level-10 item (× the item-level factor). */
export interface QualityDef {
  key: string;
  name: string;
  grade: string;
  mult: number;
  affixes: number;
  beam: readonly [number, number, number];
  beamH: number;
  sell: number;
}
export const QUALITY = [
  { key: 'white', name: '白色', grade: '普通', mult: 1, affixes: 0, beam: [0.9, 0.88, 0.82], beamH: 0, sell: 15 },
  { key: 'green', name: '绿色', grade: '优秀', mult: 1.1, affixes: 1, beam: [0.08, 1, 0.18], beamH: 1.6, sell: 30 },
  { key: 'blue', name: '蓝色', grade: '精良', mult: 1.2, affixes: 2, beam: [0.08, 0.34, 1], beamH: 4, sell: 60 },
  { key: 'purple', name: '紫色', grade: '史诗', mult: 1.35, affixes: 3, beam: [0.63, 0.1, 1], beamH: 7, sell: 120 },
  { key: 'orange', name: '橙色', grade: '传奇', mult: 1.5, affixes: 2, beam: [1, 0.38, 0.045], beamH: 14, sell: 250 },
] as const satisfies readonly QualityDef[];
/** Quality numbers by key. */
export const Q = { white: 0, green: 1, blue: 2, purple: 3, orange: 4 } as const;
