// The arcane court as fighters: three forms of its master, five archmages, six ranks. Metres and seconds. When a blow
// lands within its clip and where the weapon's head is then is measured from the motions (arcane-clips.json).
import CLIPS from './arcane-clips.json' with { type: 'json' };
import type { AtkType } from './damage.ts';

interface Kin {
  readonly name: string;
  readonly hp: number;
  readonly speed: number;
  /** Radius of the body, height of the chest, and of the whole. */
  readonly body: number;
  readonly high: number;
  readonly tall: number;
  /** One ordinary blow; every skill counts in these. */
  readonly dmg: number;
  readonly atk: AtkType;
  /** Rest between two moves. */
  readonly rest: number;
}
export const KIN = {
  F1: { name: '星帽魔女', hp: 26000, speed: 4.2, body: 1.1, high: 2.6, tall: 4.8, dmg: 150, atk: 'magic', rest: 0.5 },
  S03A: { name: '奥术星神', hp: 26000, speed: 3, body: 1.3, high: 3.1, tall: 5.8, dmg: 170, atk: 'magic', rest: 0.6 },
  S07: { name: '蚀日女皇', hp: 26000, speed: 2.6, body: 1.4, high: 3.5, tall: 6.4, dmg: 210, atk: 'magic', rest: 0.5 },
  E01S: {
    name: '炽焰大魔导师',
    hp: 2600,
    speed: 2.5,
    body: 0.8,
    high: 1.8,
    tall: 3.3,
    dmg: 80,
    atk: 'magic',
    rest: 0.5,
  },
  E02R: { name: '极寒圣女', hp: 2300, speed: 2.3, body: 0.8, high: 1.9, tall: 3.4, dmg: 66, atk: 'magic', rest: 0.6 },
  E03R: { name: '奥术执政官', hp: 4200, speed: 1.9, body: 1, high: 1.9, tall: 3.5, dmg: 105, atk: 'normal', rest: 0.5 },
  E04R: { name: '雷霆裁决者', hp: 2500, speed: 3, body: 0.8, high: 1.8, tall: 3.3, dmg: 74, atk: 'magic', rest: 0.4 },
  E05R: { name: '时隙织命师', hp: 2200, speed: 2.3, body: 0.8, high: 1.9, tall: 3.4, dmg: 60, atk: 'magic', rest: 0.6 },
  U01: { name: '火焰术士', hp: 420, speed: 2.3, body: 0.45, high: 1.1, tall: 2, dmg: 26, atk: 'magic', rest: 0.7 },
  U02: { name: '雷霆术士', hp: 400, speed: 2.5, body: 0.45, high: 1.1, tall: 2, dmg: 22, atk: 'magic', rest: 0.7 },
  U03: { name: '寒霜法师', hp: 400, speed: 2.2, body: 0.45, high: 1.1, tall: 2, dmg: 22, atk: 'magic', rest: 0.7 },
  U04: { name: '奥术射手', hp: 360, speed: 2.6, body: 0.45, high: 1.1, tall: 2, dmg: 40, atk: 'pierce', rest: 0.6 },
  U05: { name: '魔铠守卫', hp: 1100, speed: 2.1, body: 0.55, high: 1.2, tall: 2.2, dmg: 34, atk: 'normal', rest: 0.5 },
  U06: { name: '秘法修女', hp: 380, speed: 2.2, body: 0.45, high: 1.1, tall: 2, dmg: 44, atk: 'magic', rest: 0.9 },
} as const satisfies Record<string, Kin>;
export type MageId = keyof typeof KIN;
export const MAGE_IDS = Object.keys(KIN) as MageId[];
export const isMage = (id: string): id is MageId => id in KIN;
export const LORDS = ['F1', 'S03A', 'S07'] as const;
export type LordId = (typeof LORDS)[number];
export const isLord = (id: MageId): id is LordId => (LORDS as readonly string[]).includes(id);
export const ARCHMAGES = ['E01S', 'E02R', 'E03R', 'E04R', 'E05R'] as const satisfies readonly MageId[];
export const COURT_RANKS = ['U01', 'U02', 'U03', 'U04', 'U05', 'U06'] as const satisfies readonly MageId[];

interface Clip {
  readonly seconds: number;
  readonly stride?: number;
  readonly hits?: readonly number[];
  readonly tip?: readonly (readonly number[])[];
}
export function mageClip(id: MageId, clip: string): Clip {
  const c = (CLIPS as Record<string, Record<string, Clip>>)[id]?.[clip];
  if (!c) throw Error(`${id} has no clip ${clip}`);
  return c;
}
/** The second blow `k` of `clip` lands at. */
export const beatOf = (id: MageId, clip: string, k = 0): number => mageClip(id, clip).hits?.[k] ?? 0;

export interface MageMove {
  readonly clip: string;
  readonly name: string;
  readonly note: string;
  /** How far off the mark may be, and seconds before it comes again. */
  readonly cast: number;
  readonly wait: number;
  /** Nothing but death stops it, and its place is fixed when it begins. */
  readonly great?: boolean;
}
const blow = (name: string, cast: number, note: string): MageMove => ({ clip: 'Attack', name, note, cast, wait: 0 });
/** The first is the ordinary blow, the last the greatest. */
export const MAGE_MOVES: Readonly<Record<MageId, readonly MageMove[]>> = {
  F1: [
    blow('弹星', 13, '杖尖甩出一颗弧线星弹，落地炸成星砂'),
    { clip: 'Swap', name: '摘星换位', note: '掷出星光，人随星走，原地留下的帽影随后塌落炸开', cast: 14, wait: 9 },
    { clip: 'Chase', name: '顽星追逐', note: '三颗星错峰追击，临近才锁定落点，可横向躲开', cast: 16, wait: 7 },
    {
      clip: 'Ultimate',
      name: '偷星戏法',
      note: '三顶巨帽从天扣下，一真两假；星潮喷满全场，只有真身那一侧留着通道',
      cast: 15,
      wait: 18,
      great: true,
    },
  ],
  S03A: [
    blow('星页飞刃', 14, '法典翻开，三张书页化作飞刃贯穿一线'),
    { clip: 'Road', name: '霜星引路', note: '冰径一段段向前冻结，沿途减速并挂上霜印', cast: 15, wait: 7 },
    { clip: 'Signs', name: '雷星追印', note: '雷星沿霜印依次弹跳，逐个引爆', cast: 17, wait: 7 },
    {
      clip: 'Ultimate',
      name: '星河连咏',
      note: '前三拍冻出三条冰径，后三拍雷星沿径追击，最后在交汇点掀起冰爆',
      cast: 16,
      wait: 20,
      great: true,
    },
  ],
  S07: [
    blow('日冕裁线', 15, '日轮脱手，沿指尖金线裁过去再飞回来'),
    { clip: 'Pull', name: '蚀光牵引', note: '小黑日把敌人拽到一处，随即坍缩', cast: 15, wait: 8 },
    { clip: 'Rift', name: '王权裂隙', note: '两道金缝划开地面，停一拍后沿缝喷发', cast: 16, wait: 8 },
    {
      clip: 'Ultimate',
      name: '万象终焉·黑日坠世',
      note: '黑日吞光后坠落；两条光隙贯穿危险区，站在里面就安全',
      cast: 20,
      wait: 24,
      great: true,
    },
  ],
  E01S: [
    blow('烬羽弹', 12, '羽形火弹，连续命中叠「余烬」，五层引爆'),
    { clip: 'Wall', name: '烬羽火墙', note: '横扫出一道持续灼烧的火墙', cast: 11, wait: 9 },
    { clip: 'Wind', name: '焚风', note: '火浪向前推开，掀退敌人', cast: 9, wait: 8 },
    {
      clip: 'Ultimate',
      name: '焚天折翼',
      note: '两道火墙像双翼向中间合拢，交线炸起火柱',
      cast: 13,
      wait: 20,
      great: true,
    },
  ],
  E02R: [
    blow('冰锥', 12, '冰锥命中挂霜印'),
    { clip: 'Ground', name: '冻土', note: '冰面沿前排蔓延，冻住并挂印', cast: 9, wait: 9 },
    { clip: 'Prison', name: '冰棱', note: '冰枪从带印的敌人脚下刺出', cast: 14, wait: 8 },
    {
      clip: 'Ultimate',
      name: '白昼冰葬',
      note: '冰壁层层合拢封住敌群，再从里向外崩碎',
      cast: 12,
      wait: 22,
      great: true,
    },
  ],
  E03R: [
    blow('沉步重拳', 2.4, '踏步直拳，拳风震退身前敌人'),
    { clip: 'Law', name: '星律截断', note: '石板展开成截面，拦下飞弹并蓄能', cast: 14, wait: 10 },
    { clip: 'Charge', name: '裁决推进', note: '石板在前，一路把敌人推出去', cast: 9, wait: 9 },
    {
      clip: 'Ultimate',
      name: '天穹裁庭',
      note: '五面折光墙升空列阵，把蓄能沿盾面齐射',
      cast: 16,
      wait: 22,
      great: true,
    },
  ],
  E04R: [
    blow('引雷指', 11, '指尖落雷；命中强敌叠「引雷印」'),
    { clip: 'Lock', name: '锁霆', note: '雷笼锁住最强的敌人，并叠满雷印', cast: 14, wait: 9 },
    { clip: 'Pierce', name: '穿云判决', note: '两道雷光交叉贯穿，僵直普通敌人', cast: 14, wait: 8 },
    { clip: 'Ultimate', name: '万钧归一', note: '收拢所有雷印，合成一记粗重落雷', cast: 15, wait: 20, great: true },
  ],
  E05R: [
    blow('黑白丝线', 12, '双手射出丝线；每施展三次技能，下一次由幻影再补一轮'),
    { clip: 'Mirror', name: '双生镜影', note: '面具放出两名分身，持续 12 秒，各有 40% 伤害', cast: 16, wait: 16 },
    { clip: 'Call', name: '异界征召', note: '召来两名精英的投影，协战 15 秒', cast: 18, wait: 20 },
    {
      clip: 'Ultimate',
      name: '万象归阵',
      note: '黑白裂隙把附近友军召回身边，恢复 25% 生命并获得护盾',
      cast: 30,
      wait: 24,
      great: true,
    },
  ],
  U01: [
    blow('火弹', 9, '火弹引燃，留下短时灼烧'),
    { clip: 'Skill', name: '震地火环', note: '法杖顿地，火环荡开；踩中霜印触发蒸汽冲击', cast: 5, wait: 8 },
  ],
  U02: [
    blow('雷链', 9, '短链在三名敌人间跳跃，霜印优先'),
    { clip: 'Skill', name: '引雷', note: '举杖引雷入杖，再劈向目标', cast: 10, wait: 8 },
  ],
  U03: [
    blow('冰矢', 9, '冰矢减速并挂霜印'),
    { clip: 'Skill', name: '霜扇', note: '扇形寒流，全部挂霜印', cast: 6, wait: 8 },
  ],
  U04: [
    blow('点杀', 15, '拉满弓弦，箭从弦上离开'),
    { clip: 'Skill', name: '跪射贯星', note: '单膝跪地长蓄力，一箭贯穿整排', cast: 17, wait: 9 },
  ],
  U05: [
    blow('冲拳', 1.4, '弓步冲拳'),
    { clip: 'Skill', name: '沉肩扛线', note: '双臂撑开护罩，替身边友军挡下伤害', cast: 6, wait: 10 },
  ],
  U06: [
    blow('晨祷', 11, '光带流进伤势最重的友军；无人受伤就待机'),
    { clip: 'Skill', name: '圣歌', note: '翻开经卷，同时治疗多名友军', cast: 11, wait: 9 },
  ],
};
export const moveOf = (id: MageId, clip: string): MageMove | undefined => MAGE_MOVES[id].find((m) => m.clip === clip);

/** The master changes form at these shares of her whole life, once each and in this order. */
export const LORD_TURNS = [0.65, 0.3] as const;
/** Lights of the passive that make it repeat the last pairing. */
export const LIGHTS = 6;
/** The black sun: metres of the ground it takes, how far to each side of its middle the two safe lanes run, and
 *  half their width; and what of the clip is what. */
export const BLACK_SUN = {
  r: 12,
  lane: 6,
  half: 1.5,
  dmg: 9,
  lift: 0.8,
  snap: 2.12,
  land: beatOf('S07', 'Ultimate'),
} as const;
export const inLane = (across: number): boolean => Math.abs(Math.abs(across) - BLACK_SUN.lane) < BLACK_SUN.half;
/** The hats: how far from the middle they come down, how far the stars reach, half the way out beside the true one. */
export const HATS = { out: 7, r: 9.5, half: 1.8, falls: [0.3, 0.52, 0.74], dmg: 4.5 } as const;
/** The six beats: radius of the three roads' ends, half a road's width. */
export const VERSE_BEATS = { long: 17, half: 1.5, fan: 0.5, burst: 6 } as const;
export const ECHO = {
  every: 3,
  clones: 12,
  share: 0.4,
  called: 15,
  most: 4,
  recall: 26,
  heal: 0.25,
  shield: 0.3,
} as const;
export const FROST_LASTS = 9;
