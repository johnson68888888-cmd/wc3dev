// The sky forge 苍穹机械神庭 on its lab page: the 31 models, the zone each stands in, and where (m). `top`: height its
// name hangs at. Sizes come baked into the models (tools/sky/cast.mjs).
export const ZONES = {
  hall: '中立建筑',
  power: '电力设施',
  tower: '防御塔',
  unit: '机械兵种',
  boss: '苍翼龙皇',
} as const;
export type SkyZone = keyof typeof ZONES;
interface Exhibit {
  readonly name: string;
  readonly zone: SkyZone;
  readonly x: number;
  readonly z: number;
  readonly top: number;
  /** Named on the map like every neutral landmark. */
  readonly landmark?: boolean;
}
export const SKY = {
  B01B: { name: '龙脊机械工坊', zone: 'hall', x: -52, z: -64, top: 9.5, landmark: true },
  B02: { name: '苍穹能源圣殿', zone: 'hall', x: -29, z: -66, top: 17.4, landmark: true },
  B03: { name: '龙皇神庭', zone: 'hall', x: 0, z: -68, top: 22.6, landmark: true },
  B04C: { name: '三联机兵巢', zone: 'hall', x: 29, z: -65, top: 12, landmark: true },
  B05: { name: '星核宝库', zone: 'hall', x: 52, z: -64, top: 11.6, landmark: true },
  J2: { name: '苍翼龙皇', zone: 'boss', x: -13, z: -46, top: 10.4 },
  J3: { name: '苍翼龙皇·天穹裁决', zone: 'boss', x: 14, z: -46, top: 13.9 },
  P01: { name: '蒸汽发电厂', zone: 'power', x: -62, z: -42, top: 7.3 },
  P02: { name: '雷霆反应炉', zone: 'power', x: -47, z: -42, top: 9.6 },
  P03: { name: '电磁维修站', zone: 'power', x: -32, z: -42, top: 7.3 },
  P04: { name: '超载装置', zone: 'power', x: 33, z: -42, top: 6 },
  P05: { name: '电网发生器', zone: 'power', x: 46, z: -42, top: 6.9 },
  P06: { name: '苍穹护盾塔', zone: 'power', x: 60, z: -42, top: 9.8 },
  T01: { name: '机械炮塔', zone: 'tower', x: -61, z: -24, top: 4.1 },
  T02: { name: '六管风暴机炮', zone: 'tower', x: -49, z: -24, top: 4 },
  T03: { name: '重型穿甲炮', zone: 'tower', x: -37, z: -24, top: 3.6 },
  T04: { name: '雷电塔', zone: 'tower', x: -26, z: -24, top: 5.9 },
  T05: { name: '连锁闪电塔', zone: 'tower', x: -15.5, z: -24, top: 6.1 },
  T06: { name: '聚能电磁炮', zone: 'tower', x: 15.5, z: -24, top: 4.6 },
  T07: { name: '火箭塔', zone: 'tower', x: 26, z: -24, top: 5.1 },
  T08: { name: '暴雨火箭阵列', zone: 'tower', x: 37, z: -24, top: 4.6 },
  T09: { name: '破城重型导弹', zone: 'tower', x: 49, z: -24, top: 6.1 },
  T10: { name: '龙皇天罚塔', zone: 'tower', x: 0, z: -27, top: 9.2 },
  U01: { name: '苍钢近卫', zone: 'unit', x: -35, z: -8, top: 3.3 },
  U02: { name: '裂空猎鹰', zone: 'unit', x: -26, z: -8, top: 4.1 },
  U03: { name: '雷牙战狼', zone: 'unit', x: -17.5, z: -8, top: 2.7 },
  U04: { name: '浮游修复者', zone: 'unit', x: -10, z: -8, top: 2.9 },
  U05: { name: '裂地巨蝎', zone: 'unit', x: -1, z: -8, top: 4 },
  U06: { name: '苍翼裁决者', zone: 'unit', x: 8, z: -8, top: 4.3 },
  U07: { name: '山岳泰坦', zone: 'unit', x: 18, z: -8, top: 6.9 },
  U08: { name: '星陨亚龙', zone: 'unit', x: 32, z: -8, top: 7.3 },
} as const satisfies Record<string, Exhibit>;
export type SkyId = keyof typeof SKY;
/** Closer together while a zone is shown by itself: x, z. */
export const CLOSE: Partial<Record<SkyId, readonly [number, number]>> = {
  P01: [-18, -44],
  P02: [0, -46],
  P03: [18, -44],
  P04: [-18, -26],
  P05: [-2, -27],
  P06: [20, -24],
  T04: [-25, -30],
  T06: [-13, -31],
  T10: [0, -33],
  T09: [13.5, -31],
  T05: [25, -30],
  T01: [-22, -18],
  T02: [-11, -17],
  T03: [0, -17],
  T07: [11, -17],
  T08: [22, -18],
};
/** The faction at war: ten towers in a line behind the eight, near enough to fire over them. x, z. */
export const FRONT: Partial<Record<SkyId, readonly [number, number]>> = {
  T01: [-36, -7],
  T02: [-27, -9],
  T07: [-18, -11],
  T04: [-10, -14],
  T10: [0, -17],
  T05: [10, -14],
  T08: [18, -11],
  T03: [27, -9],
  T06: [36, -7],
  T09: [-23, -21],
  U01: [-22, 3],
  U02: [-30, 4],
  U03: [-14, 5],
  U04: [-8, -2],
  U05: [13, 4],
  U06: [8, 0],
  U07: [22, 3],
  U08: [34, 3],
};
export const SKY_IDS = Object.keys(SKY) as SkyId[];
export const inZone = (zone: SkyZone): SkyId[] => SKY_IDS.filter((id) => SKY[id].zone === zone);

/** Simulated supply of the page: how strongly the machines run and glow. */
export const SUPPLY = {
  off: { name: '断电', run: 0, glow: 0 },
  on: { name: '通电', run: 1, glow: 1 },
  over: { name: '超载', run: 1.9, glow: 2.1 },
} as const;
export type Supply = keyof typeof SUPPLY;
