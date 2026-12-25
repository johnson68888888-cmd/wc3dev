// The arcane court as fighters: three forms of its master, five archmages, six ranks. Metres and seconds. When a blow
// lands within its clip and where the weapon's head is then is measured from the motions (arcane-clips.json).
import { t } from '../i18n/t.ts';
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
  F1: { name: t`星帽魔女`, hp: 26000, speed: 4.2, body: 1.1, high: 2.6, tall: 4.8, dmg: 150, atk: 'magic', rest: 0.5 },
  S03A: { name: t`奥术星神`, hp: 26000, speed: 3, body: 1.3, high: 3.1, tall: 5.8, dmg: 170, atk: 'magic', rest: 0.6 },
  S07: { name: t`蚀日女皇`, hp: 26000, speed: 2.6, body: 1.4, high: 3.5, tall: 6.4, dmg: 210, atk: 'magic', rest: 0.5 },
  E01S: {
    name: t`炽焰大魔导师`,
    hp: 2600,
    speed: 2.5,
    body: 0.8,
    high: 1.8,
    tall: 3.3,
    dmg: 80,
    atk: 'magic',
    rest: 0.5,
  },
  E02R: { name: t`极寒圣女`, hp: 2300, speed: 2.3, body: 0.8, high: 1.9, tall: 3.4, dmg: 66, atk: 'magic', rest: 0.6 },
  E03R: {
    name: t`奥术执政官`,
    hp: 4200,
    speed: 1.9,
    body: 1,
    high: 1.9,
    tall: 3.5,
    dmg: 105,
    atk: 'normal',
    rest: 0.5,
  },
  E04R: { name: t`雷霆裁决者`, hp: 2500, speed: 3, body: 0.8, high: 1.8, tall: 3.3, dmg: 74, atk: 'magic', rest: 0.4 },
  E05R: {
    name: t`时隙织命师`,
    hp: 2200,
    speed: 2.3,
    body: 0.8,
    high: 1.9,
    tall: 3.4,
    dmg: 60,
    atk: 'magic',
    rest: 0.6,
  },
  U01: { name: t`火焰术士`, hp: 420, speed: 2.3, body: 0.45, high: 1.1, tall: 2, dmg: 26, atk: 'magic', rest: 0.7 },
  U02: { name: t`雷霆术士`, hp: 400, speed: 2.5, body: 0.45, high: 1.1, tall: 2, dmg: 22, atk: 'magic', rest: 0.7 },
  U03: { name: t`寒霜法师`, hp: 400, speed: 2.2, body: 0.45, high: 1.1, tall: 2, dmg: 22, atk: 'magic', rest: 0.7 },
  U04: { name: t`奥术射手`, hp: 360, speed: 2.6, body: 0.45, high: 1.1, tall: 2, dmg: 40, atk: 'pierce', rest: 0.6 },
  U05: { name: t`魔铠守卫`, hp: 1100, speed: 2.1, body: 0.55, high: 1.2, tall: 2.2, dmg: 34, atk: 'normal', rest: 0.5 },
  U06: { name: t`秘法修女`, hp: 380, speed: 2.2, body: 0.45, high: 1.1, tall: 2, dmg: 44, atk: 'magic', rest: 0.9 },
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
/** The motion `clip` of a figure, or of the beast she calls. */
export function clipOf(id: string, clip: string): Clip {
  const c = (CLIPS as Record<string, Record<string, Clip>>)[id]?.[clip];
  if (!c) throw Error(`${id} has no clip ${clip}`);
  return c;
}
export const mageClip = (id: MageId, clip: string): Clip => clipOf(id, clip);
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
    blow(t`翻牌`, 13, t`甩出一张牌，在敌人面前翻成一人高：剑、炎、雷三张轮着来`),
    {
      clip: 'Lay',
      name: t`盖放·伏卡`,
      note: t`三张大牌扣在地上，踩中就立起，锁链拖人再炸开；被近身时与牌换位`,
      cast: 15,
      wait: 9,
    },
    {
      clip: 'Summon',
      name: t`召唤·星兽`,
      note: t`法杖把牌钉进地里，星轮法阵裂开，星狮跃出扑进人群`,
      cast: 16,
      wait: 12,
    },
    {
      clip: 'Ultimate',
      name: t`五卡归一`,
      note: t`五张牌合成一张巨牌，星兽真身从牌里走出：落地、咆哮、横扫`,
      cast: 17,
      wait: 20,
      great: true,
    },
  ],
  S03A: [
    blow(t`落笔`, 14, t`指尖一划，星墨化成十米长的刀锋`),
    {
      clip: 'Winter',
      name: t`翻页·凛冬`,
      note: t`整片地面像书页一样翻过来拍下，背面是冰原，留下霜印`,
      cast: 16,
      wait: 8,
    },
    {
      clip: 'Thunder',
      name: t`翻页·雷原`,
      note: t`书页拍下，山峰从纸上弹起，雷在峰与敌人之间连跳三轮`,
      cast: 16,
      wait: 8,
    },
    {
      clip: 'Ultimate',
      name: t`终章`,
      note: t`巨书在敌人脚下摊开，冰雪城堡立起来；她合上书，连城带人一起夹碎`,
      cast: 17,
      wait: 22,
      great: true,
    },
  ],
  S07: [
    blow(
      t`日冕裁线`,
      15,
      t`日轮沿金线裁过去再飞回来；被动「三相同台」：两个虚影轮流融进这一击，回程时日蚀火浪从两侧合拢`,
    ),
    {
      clip: 'Pull',
      name: t`蚀光牵引`,
      note: t`六张巨卡甩出锁链，和小黑日一起把敌人拽到一处；六张巨页合拢盖下再炸开，漫出一道霜浪`,
      cast: 15,
      wait: 8,
    },
    {
      clip: 'Flash',
      name: t`瞬影·千断`,
      note: t`踏进影子，十三道黑线穿过人群；她背身现形，一个响指，斩线与落雷同时爆发`,
      cast: 16,
      wait: 9,
    },
    {
      clip: 'Ultimate',
      name: t`万象终焉·黑日坠世`,
      note: t`她按着黑日一起落下，三道日蚀火浪向外翻卷，留下的卡牌再对射一轮；站在两条光隙里就安全`,
      cast: 20,
      wait: 24,
      great: true,
    },
  ],
  E01S: [
    blow(t`烬羽弹`, 12, t`羽形火弹，连续命中叠「余烬」，五层引爆`),
    { clip: 'Wall', name: t`烬羽火墙`, note: t`横扫出一道持续灼烧的火墙`, cast: 11, wait: 9 },
    { clip: 'Wind', name: t`焚风`, note: t`火浪向前推开，掀退敌人`, cast: 9, wait: 8 },
    {
      clip: 'Ultimate',
      name: t`焚天折翼`,
      note: t`两道火墙像双翼向中间合拢，交线炸起火柱`,
      cast: 13,
      wait: 20,
      great: true,
    },
  ],
  E02R: [
    blow(t`冰锥`, 12, t`冰锥命中挂霜印`),
    { clip: 'Ground', name: t`冻土`, note: t`冰面沿前排蔓延，冻住并挂印`, cast: 9, wait: 9 },
    { clip: 'Prison', name: t`冰棱`, note: t`冰枪从带印的敌人脚下刺出`, cast: 14, wait: 8 },
    {
      clip: 'Ultimate',
      name: t`白昼冰葬`,
      note: t`冰壁层层合拢封住敌群，再从里向外崩碎`,
      cast: 12,
      wait: 22,
      great: true,
    },
  ],
  E03R: [
    blow(t`沉步重拳`, 2.4, t`踏步直拳，拳风震退身前敌人`),
    { clip: 'Law', name: t`星律截断`, note: t`石板展开成截面，拦下飞弹并蓄能`, cast: 14, wait: 10 },
    { clip: 'Charge', name: t`裁决推进`, note: t`石板在前，一路把敌人推出去`, cast: 9, wait: 9 },
    {
      clip: 'Ultimate',
      name: t`天穹裁庭`,
      note: t`五面折光墙升空列阵，把蓄能沿盾面齐射`,
      cast: 16,
      wait: 22,
      great: true,
    },
  ],
  E04R: [
    blow(t`引雷指`, 11, t`指尖落雷；命中强敌叠「引雷印」`),
    { clip: 'Lock', name: t`锁霆`, note: t`雷笼锁住最强的敌人，并叠满雷印`, cast: 14, wait: 9 },
    { clip: 'Pierce', name: t`穿云判决`, note: t`两道雷光交叉贯穿，僵直普通敌人`, cast: 14, wait: 8 },
    { clip: 'Ultimate', name: t`万钧归一`, note: t`收拢所有雷印，合成一记粗重落雷`, cast: 15, wait: 20, great: true },
  ],
  E05R: [
    blow(t`黑白丝线`, 12, t`双手射出丝线；每施展三次技能，下一次由幻影再补一轮`),
    { clip: 'Mirror', name: t`双生镜影`, note: t`面具放出两名分身，持续 12 秒，各有 40% 伤害`, cast: 16, wait: 16 },
    { clip: 'Call', name: t`异界征召`, note: t`召来两名精英的投影，协战 15 秒`, cast: 18, wait: 20 },
    {
      clip: 'Ultimate',
      name: t`万象归阵`,
      note: t`黑白裂隙把附近友军召回身边，恢复 25% 生命并获得护盾`,
      cast: 30,
      wait: 24,
      great: true,
    },
  ],
  U01: [
    blow(t`火弹`, 9, t`火弹引燃，留下短时灼烧`),
    { clip: 'Skill', name: t`震地火环`, note: t`法杖顿地，火环荡开；踩中霜印触发蒸汽冲击`, cast: 5, wait: 8 },
  ],
  U02: [
    blow(t`雷链`, 9, t`短链在三名敌人间跳跃，霜印优先`),
    { clip: 'Skill', name: t`引雷`, note: t`举杖引雷入杖，再劈向目标`, cast: 10, wait: 8 },
  ],
  U03: [
    blow(t`冰矢`, 9, t`冰矢减速并挂霜印`),
    { clip: 'Skill', name: t`霜扇`, note: t`扇形寒流，全部挂霜印`, cast: 6, wait: 8 },
  ],
  U04: [
    blow(t`点杀`, 15, t`拉满弓弦，箭从弦上离开`),
    { clip: 'Skill', name: t`跪射贯星`, note: t`单膝跪地长蓄力，一箭贯穿整排`, cast: 17, wait: 9 },
  ],
  U05: [
    blow(t`冲拳`, 1.4, t`弓步冲拳`),
    { clip: 'Skill', name: t`沉肩扛线`, note: t`双臂撑开护罩，替身边友军挡下伤害`, cast: 6, wait: 10 },
  ],
  U06: [
    blow(t`晨祷`, 11, t`光带流进伤势最重的友军；无人受伤就待机`),
    { clip: 'Skill', name: t`圣歌`, note: t`翻开经卷，同时治疗多名友军`, cast: 11, wait: 9 },
  ],
};
export const moveOf = (id: MageId, clip: string): MageMove | undefined => MAGE_MOVES[id].find((m) => m.clip === clip);

/** The master changes form at these shares of her whole life, once each and in this order. */
export const LORD_TURNS = [0.65, 0.3] as const;
/** Lights of the passive that make it repeat the last pairing. */
export const LIGHTS = 6;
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
