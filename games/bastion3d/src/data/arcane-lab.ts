// The arcane court 万象奥庭 on its lab page: every piece with its zone and place, and the seven towers' numbers. x, z in
// metres; `top`: height its name hangs at. Sizes come baked into the models (tools/arcane/pieces.mjs).
import { KIN, type MageId } from './arcane.ts';

export const ARCANE_ZONES = {
  lord: '万法之主',
  elite: '精英',
  rank: '基础兵',
  hall: '地标',
  spire: '城防',
  relic: '法器',
} as const;
export type ArcaneZone = keyof typeof ARCANE_ZONES;
interface Exhibit {
  readonly name: string;
  readonly zone: ArcaneZone;
  readonly x: number;
  readonly z: number;
  readonly top: number;
  /** Its name stands over it. */
  readonly landmark?: true;
}
const man = (id: MageId, zone: ArcaneZone, x: number, z: number): Exhibit => ({
  name: KIN[id].name,
  zone,
  x,
  z,
  top: KIN[id].tall,
});
export const ARCANE = {
  F1: man('F1', 'lord', -9, -40),
  S03A: man('S03A', 'lord', 0, -42),
  S07: man('S07', 'lord', 9, -40),
  E01S: man('E01S', 'elite', -12, -25),
  E02R: man('E02R', 'elite', -6, -26),
  E03R: man('E03R', 'elite', 0, -27),
  E04R: man('E04R', 'elite', 6, -26),
  E05R: man('E05R', 'elite', 12, -25),
  U01: man('U01', 'rank', -8, -14),
  U02: man('U02', 'rank', -4.8, -14),
  U03: man('U03', 'rank', -1.6, -14),
  U04: man('U04', 'rank', 1.6, -14),
  U05: man('U05', 'rank', 4.8, -14),
  U06: man('U06', 'rank', 8, -14),
  B01: { name: '万象天空城', zone: 'hall', landmark: true, x: 0, z: -76, top: 30 },
  B02: { name: '大魔法学院', zone: 'hall', landmark: true, x: -32, z: -68, top: 22 },
  B03: { name: '元素祭坛', zone: 'hall', landmark: true, x: 32, z: -68, top: 14 },
  B04: { name: '魔力水晶矿', zone: 'hall', landmark: true, x: -60, z: -60, top: 15 },
  B05: { name: '禁咒图书馆', zone: 'hall', landmark: true, x: 58, z: -62, top: 16 },
  B06: { name: '奥术传送阵', zone: 'hall', landmark: true, x: 26, z: -44, top: 14.5 },
  T01: { name: '魔力源泉', zone: 'spire', landmark: true, x: -28, z: -40, top: 7 },
  T02: { name: '烈焰焚烧塔', zone: 'spire', landmark: true, x: -44, z: -30, top: 13.5 },
  T03: { name: '连锁雷霆塔', zone: 'spire', landmark: true, x: -31, z: -24, top: 14 },
  T04: { name: '极寒尖塔', zone: 'spire', landmark: true, x: -56, z: -22, top: 14 },
  T05: { name: '奥术歼灭塔', zone: 'spire', landmark: true, x: 29, z: -24, top: 9 },
  T06: { name: '魔法屏障塔', zone: 'spire', landmark: true, x: 42, z: -28, top: 10 },
  T07: { name: '禁咒高塔', zone: 'spire', landmark: true, x: 56, z: -24, top: 15 },
  W01: { name: '偷星权杖', zone: 'relic', x: -14, z: -4, top: 3 },
  W02: { name: '万象法典', zone: 'relic', x: -11, z: -4, top: 2 },
  W03: { name: '烬羽神杖', zone: 'relic', x: -8.2, z: -4, top: 3 },
  W04: { name: '霜花圣杖', zone: 'relic', x: -5.4, z: -4, top: 3 },
  W05: { name: '星律石板', zone: 'relic', x: -2.4, z: -4, top: 3 },
  W06: { name: '赤炭法杖', zone: 'relic', x: 0.6, z: -4, top: 2 },
  W07: { name: '引雷杖', zone: 'relic', x: 3, z: -4, top: 2 },
  W08: { name: '凝霜杖', zone: 'relic', x: 5.4, z: -4, top: 2 },
  W09: { name: '星弦长弓', zone: 'relic', x: 8, z: -4, top: 2 },
  W10: { name: '晨祷经卷', zone: 'relic', x: 10.6, z: -4, top: 2 },
  W11: { name: '蚀日日轮', zone: 'relic', x: 14.4, z: -4, top: 4 },
} as const satisfies Record<string, Exhibit>;
export type ArcaneId = keyof typeof ARCANE;
export const ARCANE_IDS = Object.keys(ARCANE) as ArcaneId[];
export const inArcane = (zone: ArcaneZone): ArcaneId[] => ARCANE_IDS.filter((id) => ARCANE[id].zone === zone);

interface SpireDef {
  readonly range: number;
  readonly dmg: number;
  readonly every: number;
  /** Seconds from the first light to the spell. */
  readonly windup: number;
  /** Height its spell leaves at, and metres before its middle. */
  readonly top: number;
  readonly ahead: number;
  readonly note: string;
}
/** The well's range is its ground: there the towers hand each other their spells. */
export const SPIRE = {
  T01: { range: 24, dmg: 0, every: 0, windup: 0, top: 3.4, ahead: 0, note: '泉域内各塔法术接力；域外照常独立攻击' },
  T02: {
    range: 26,
    dmg: 90,
    every: 2.2,
    windup: 0.7,
    top: 7.5,
    ahead: 3.5,
    note: '龙口汇火，火团命中霜印触发蒸汽冲击',
  },
  T03: { range: 27, dmg: 60, every: 2, windup: 0.5, top: 12.8, ahead: 0, note: '塔尖导电，优先跳向带霜印的敌人' },
  T04: { range: 26, dmg: 42, every: 1.7, windup: 0.5, top: 13, ahead: 0, note: '三枚冰刺减速并挂霜印' },
  T05: { range: 30, dmg: 170, every: 2.8, windup: 0.9, top: 6.1, ahead: 5.8, note: '晶体对准，光束击穿一线' },
  T06: {
    range: 0,
    dmg: 0,
    every: 0,
    windup: 0,
    top: 7,
    ahead: 0,
    note: '护罩只在飞弹撞上的位置亮起，挡满次数后碎裂，稍后重生',
  },
  T07: { range: 38, dmg: 260, every: 3, windup: 0.9, top: 13.6, ahead: 0, note: '积满接力后，对最密的敌群降下五星' },
} as const satisfies Record<string, SpireDef>;
export type SpireId = keyof typeof SPIRE;
export const isSpire = (id: string): id is SpireId => id in SPIRE;
