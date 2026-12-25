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
  /** Share of the size it was modelled in, on the lab page as in a match. */
  readonly size: number;
  readonly dmg: number;
  readonly every: number;
  /** Seconds from the first light to the spell. */
  readonly windup: number;
  /** Height its spell leaves at, and metres before its middle, as modelled. */
  readonly top: number;
  readonly ahead: number;
  readonly note: string;
}
/** The well's range is its ground: there the towers hand each other their spells. */
export const SPIRE = {
  T01: {
    range: 24,
    size: 0.45,
    dmg: 0,
    every: 0,
    windup: 0,
    top: 3.4,
    ahead: 0,
    note: '泉域内各塔法术接力；域外照常独立攻击',
  },
  T02: {
    range: 26,
    size: 0.5,
    dmg: 85,
    every: 4.2,
    windup: 0.9,
    top: 7.5,
    ahead: 3.5,
    note: '龙口喷出火河横扫敌群，留下一片火海；烧到霜印触发蒸汽冲击',
  },
  T03: {
    range: 28,
    size: 0.55,
    dmg: 95,
    every: 3.4,
    windup: 0.8,
    top: 12.8,
    ahead: 0,
    note: '闪电连跳多个敌人，再引一道天雷劈开地面',
  },
  T04: {
    range: 28,
    size: 0.54,
    dmg: 170,
    every: 4,
    windup: 0.8,
    top: 13,
    ahead: 0,
    note: '巨型冰陨砸进敌群，冰林破土而出，减速并挂霜印',
  },
  T05: {
    range: 36,
    size: 0.55,
    dmg: 120,
    every: 4,
    windup: 1,
    top: 6.1,
    ahead: 5.8,
    note: '光束笔直打到地面，横扫敌群犁开地面，停半拍后整条沟同时炸出紫晶巨刺',
  },
  T06: {
    range: 0,
    size: 0.5,
    dmg: 0,
    every: 0,
    windup: 0,
    top: 7,
    ahead: 0,
    note: '护罩只在飞弹撞上的位置亮起，挡满次数后碎裂，把周围敌人震飞，稍后重生',
  },
  T07: {
    range: 44,
    size: 0.58,
    dmg: 260,
    every: 3,
    windup: 0.9,
    top: 13.6,
    ahead: 0,
    note: '积满接力后，群星在最密的敌群头顶连成星座，逐颗坠落，最后落下主星',
  },
} as const satisfies Record<string, SpireDef>;
/** What the towers' great spells do: seconds, metres, shares of the tower's damage. */
export const BREATH = { lasts: 1.2, beats: 9, half: 9, r: 3.6, burns: 4 } as const;
export const SKYBOLT = { wait: 0.3, r: 6, share: 2.6, links: 6, linked: 9, reach: 9 } as const;
export const COMET = { falls: 0.85, r: 8 } as const;
/** Where the lance's turret sits on its tower. */
export const LANCE_SEAT = { y: 3.92, z: -0.5 } as const;
/** What its barrel tips about, from there. */
export const LANCE_HINGE = { y: 1.6, z: 0 } as const;
/** The lance's one straight beam: its foot ploughs across the crowd, `side` metres to each hand of its foe. */
export const BLADE = { lasts: 0.7, side: 14, cuts: 15, r: 4, after: 0.12, dip: 0.22, hold: 0.32 } as const;
/** Then the whole furrow goes up at once: metres before and behind it, share of the tower's damage. */
export const UPHEAVAL = { near: 5, beyond: 11, share: 4, push: 4, stun: 1.2 } as const;
export const SPIRE_DOME = { r: 13, shots: 40, bears: 1800, back: 20, bursts: 16, dmg: 240 } as const;
/** Pairings the high tower waits for, or seconds without any; stars that fall, the last of them much the greatest. */
export const SENTENCE = {
  needs: 4,
  alone: 45,
  warns: 1.5,
  r: 12,
  stars: 9,
  apart: 0.11,
  last: 0.75,
  great: 10,
} as const;
export type SpireId = keyof typeof SPIRE;
export const isSpire = (id: string): id is SpireId => id in SPIRE;
