// Independent horde sites and their production recipes. Model aliases cover unshipped roles only.
import { t } from '../i18n/t.ts';
import type { Cost } from './def-shape.ts';
export const price = (essence: number, bone: number, soul: number): Cost => ({ gold: 0, wood: 0, essence, bone, soul });
/** `h`: height of the finished model as drawn, m. The model fills its ground, so a wider plot is a taller house: no
 *  boss may stand above the roof of its own hall. */
function site(
  name: string,
  w: number,
  depth: number,
  h: number,
  hp: number,
  bt: number,
  cost: Cost,
  preview: string,
  tech: string,
  requires: string,
) {
  return {
    ...cost,
    name,
    w,
    depth,
    h,
    hp,
    bt,
    preview,
    tech,
    requires: requires ? [requires] : [],
    sight: 12,
    terr: 0,
    alarm: 18,
    armorType: 'medium' as const,
    armor: 3,
    flammable: 0.6,
    burnPct: 0.01,
    siteHp: 0.3,
  };
}
export const COLONY = {
  S01: { ...site(t`拼尸作坊`, 4, 4, 3.6, 850, 18, price(60, 10, 0), 'pool', '', 'R01'), note: t`错臂缝尸` },
  S03: { ...site(t`兽骨缝棚`, 5, 5, 2.5, 780, 16, price(55, 15, 0), 'pool', '', 'R02'), note: t`拼骨尸犬` },
  S05: { ...site(t`双生孵床`, 5, 5, 4.8, 1050, 24, price(75, 20, 0), 'pool', '', 'S01'), note: t`双生缝尸` },
  B01: { ...site(t`铸骨熔炉`, 6, 6, 4.2, 1350, 32, price(90, 45, 0), 'pool', 'armour', ''), note: t`负城巨尸` },
  B02: { ...site(t`瘟疫酿坊`, 5, 5, 4, 1050, 28, price(80, 25, 0), 'pool', 'blood', ''), note: t`腐囊炮兽` },
  B03: { ...site(t`丧钟楼`, 5, 5, 4.8, 900, 25, price(70, 20, 0), 'pool', 'blood', ''), note: t`骨面夜枭` },
  B04: { ...site(t`地喉井`, 5, 5, 2.6, 1100, 28, price(80, 25, 0), 'pool', 'armour', ''), note: t`裂地潜虫` },
  B05: { ...site(t`缝尸工坊`, 5, 5, 4.6, 980, 28, price(80, 20, 5), 'pool', 'blood', ''), note: t`绯纱殓母` },
  B06: { ...site(t`引魂灯塔`, 5, 5, 5.3, 950, 26, price(75, 20, 5), 'pool', 'blood', ''), note: t`引魂魇` },
  E01: { ...site(t`铆骨重铸场`, 7, 7, 5.3, 1650, 42, price(125, 60, 8), 'pool', 'armour', 'B01'), note: t`铆骨刑卫` },
  E03: { ...site(t`猎骸囚笼`, 6, 6, 4.7, 1400, 36, price(110, 40, 10), 'pool', 'armour', 'S03'), note: t`双首猎爵` },
  E05: { ...site(t`哀鸣风琴塔`, 5, 5, 5.5, 1200, 38, price(110, 30, 15), 'pool', 'blood', 'B06'), note: t`裂音女妖` },
  F01: {
    ...site(t`万骸王庭`, 12, 12, 8.5, 2600, 60, price(180, 85, 16), 'nest', 'crown', 'B01'),
    fells: true,
    note: t`断日傀皇`,
  },
  F03: {
    ...site(t`血茧圣殿`, 11, 11, 9.4, 2200, 55, price(170, 50, 25), 'nest', 'silk', 'B05'),
    fells: true,
    note: t`血茧圣母`,
  },
  F05: {
    ...site(t`葬龙大墓`, 12, 12, 7.9, 2400, 65, price(190, 70, 25), 'nest', 'dragon', 'B06'),
    fells: true,
    note: t`三首噬魂龙`,
  },
  F07: {
    ...site(t`断枷地牢`, 12, 12, 8.9, 2800, 60, price(175, 95, 15), 'nest', 'chains', 'B04'),
    fells: true,
    note: t`断枷狱主`,
  },
  R01: { ...site(t`腐肉培养场`, 5, 5, 3.4, 900, 20, price(50, 0, 0), 'pit', '', ''), note: t`持续产出腐肉` },
  R02: { ...site(t`白骨采掘场`, 5, 5, 3, 1000, 24, price(60, 0, 0), 'pool', '', ''), note: t`采掘骨质，接收搬运兽` },
  R03: { ...site(t`灵魂收割塔`, 4, 4, 6.9, 850, 28, price(75, 20, 0), 'totem', '', 'R02'), note: t`持续收割灵魂` },
  R04: {
    ...site(t`血肉储藏窟`, 4, 4, 2.4, 1250, 22, price(60, 15, 0), 'pit', '', 'R01'),
    note: t`腐肉上限增加 300，骨质增加 150，灵魂增加 80`,
  },
  R05: { ...site(t`尸骸回收场`, 5, 5, 3.9, 950, 25, price(65, 15, 0), 'pool', '', 'pit'), note: t`从尸坑回收骨质` },
  R06: { ...site(t`腐土之心`, 4, 4, 2.8, 1150, 32, price(80, 20, 4), 'totem', '', 'R01'), note: t`扩展腐土`, terr: 11 },
  T01: { ...site(t`黑血研究所`, 5, 5, 4.1, 1200, 30, price(90, 25, 0), 'pool', '', 'R01'), note: t`研究黑血` },
  T02: { ...site(t`骸骨锻造厂`, 5, 5, 4.1, 1400, 34, price(90, 35, 0), 'pool', '', 'R02'), note: t`研究骨甲` },
  T03: { ...site(t`禁忌祭坛`, 7, 7, 5.2, 1700, 45, price(130, 50, 10), 'nest', '', 'R03'), note: t`研究首领仪式` },
  T04: { ...site(t`尸潮号令台`, 4, 4, 6.4, 1100, 30, price(80, 20, 5), 'totem', '', ''), note: t`集结部队` },
  T05: { ...site(t`深渊传送门`, 6, 6, 6.5, 1550, 45, price(140, 60, 20), 'nest', '', 'T03'), note: t`转运援军` },
  D01: { ...site(t`骸骨城墙`, 1, 1, 1.3, 750, 8, price(6, 3, 0), 'swall', '', 'R02'), note: t`阻挡进攻` },
  D02: { ...site(t`血肉城门`, 3, 1, 3, 1200, 15, price(40, 16, 0), 'gate', '', 'R02'), note: t`放行友军` },
  D03: {
    ...site(t`瘟疫喷射塔`, 2, 2, 2.5, 900, 24, price(75, 16, 0), 'spike', 'blood', ''),
    note: t`近距喷射`,
    range: 10,
    dmg: 26,
    rate: 1.3,
    splash: 2,
    atkType: 'magic',
  },
  D04: {
    ...site(t`灵魂束缚塔`, 2, 2, 3.1, 850, 28, price(75, 20, 8), 'spike', '', 'R03'),
    note: t`束缚目标`,
    sight: 14,
    range: 14,
    dmg: 20,
    rate: 1.6,
    atkType: 'magic',
  },
  D05: {
    ...site(t`巨骸投射塔`, 3, 3, 2.6, 1300, 35, price(110, 55, 0), 'spike', 'armour', ''),
    note: t`远程投射`,
    sight: 21,
    range: 21,
    dmg: 72,
    rate: 3.2,
    splash: 3,
    atkType: 'siege',
  },
} as const;
/** The ground, m, that the models of the resource and command sites were packed for. */
export const PACKED_FOR: Readonly<Record<string, number>> = {
  R01: 4,
  R02: 4,
  R03: 3,
  R04: 3,
  R05: 4,
  R06: 3,
  T01: 4,
  T02: 4,
  T03: 5,
  T04: 3,
  T05: 4,
};
export type ColonyKey = keyof typeof COLONY;
export const COLONY_KEYS = Object.keys(COLONY) as ColonyKey[];
export const colonySite = (k: string): (typeof COLONY)[ColonyKey] | undefined =>
  Object.hasOwn(COLONY, k) ? COLONY[k as ColonyKey] : undefined;
export const FACTORIES = {
  S01: { product: 'S02', price: price(40, 5, 0), seconds: 30 },
  S03: { product: 'S04', price: price(32, 8, 0), seconds: 24 },
  S05: { product: 'S06', price: price(55, 12, 0), seconds: 36 },
  B01: { product: 'U01', price: price(75, 30, 0), seconds: 48 },
  B02: { product: 'U02', price: price(64, 16, 4), seconds: 42 },
  B03: { product: 'U03', price: price(48, 10, 3), seconds: 32 },
  B04: { product: 'U04', price: price(55, 20, 0), seconds: 36 },
  B05: { product: 'U05', price: price(60, 10, 5), seconds: 40 },
  B06: { product: 'U06', price: price(50, 10, 6), seconds: 36 },
  E01: { product: 'E02', price: price(105, 45, 10), seconds: 60 },
  E03: { product: 'E04', price: price(90, 28, 12), seconds: 50 },
  E05: { product: 'E06', price: price(90, 18, 16), seconds: 55 },
  F01: { product: 'F02', price: price(270, 120, 65), seconds: 100 },
  F03: { product: 'F04', price: price(290, 65, 80), seconds: 95 },
  F05: { product: 'F06', price: price(300, 90, 85), seconds: 110 },
  F07: { product: 'F08', price: price(260, 140, 60), seconds: 100 },
} as const;
export type FactoryKey = keyof typeof FACTORIES;
export const factoryKey = (k: string): k is FactoryKey => Object.hasOwn(FACTORIES, k);
