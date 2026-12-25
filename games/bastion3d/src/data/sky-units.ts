// The machines of the sky forge and their emperor as fighters, in metres and seconds: the same numbers for a wild
// guard, a hired one and the lab page. When a blow lands within its clip, and where the fist or muzzle is then, is
// measured from the motions (sky-clips.json).
import { t } from '../i18n/t.ts';
import type { ArmorType, AtkType } from './damage.ts';
import CLIPS from './sky-clips.json' with { type: 'json' };

interface UnitDef {
  readonly hp: number;
  readonly speed: number;
  /** Radius of its body, height of its chest, and how far its blow reaches past the body. */
  readonly body: number;
  readonly high: number;
  readonly reach: number;
  /** One ordinary blow; every skill counts in these. */
  readonly dmg: number;
  readonly atk: AtkType;
  readonly armor: number;
  readonly hide: ArmorType;
  /** Height of the whole body. */
  readonly tall: number;
  /** Rest between two blows, and between two skills. */
  readonly rest: number;
  readonly wait: number;
  /** How far away it may be when the skill begins. */
  readonly cast: number;
  readonly blow: string;
  readonly skill: string;
  readonly note: string;
}
export const UNIT = {
  U01: {
    hp: 1250,
    speed: 2.4,
    body: 0.68,
    high: 1.37,
    reach: 0.8,
    dmg: 62,
    atk: 'normal',
    armor: 7,
    hide: 'heavy',
    tall: 2.4,
    rest: 0.35,
    wait: 8,
    cast: 5,
    blow: t`贯山直拳`,
    skill: t`裂地双锤`,
    note: t`蓄力跃起，双拳砸开三圈地壳，击晕并掀飞`,
  },
  U02: {
    hp: 560,
    speed: 6,
    body: 0.65,
    high: 2.3,
    reach: 1.6,
    dmg: 64,
    atk: 'pierce',
    armor: 2,
    hide: 'light',
    tall: 2.95,
    rest: 0.5,
    wait: 7,
    cast: 13,
    blow: t`俯冲裂爪`,
    skill: t`音爆穿云`,
    note: t`翻滚升空，收翼低空掠过，音爆迟一拍在身后炸开`,
  },
  U03: {
    hp: 720,
    speed: 6.4,
    body: 0.83,
    high: 1,
    reach: 1.25,
    dmg: 46,
    atk: 'normal',
    armor: 3,
    hide: 'medium',
    tall: 1.95,
    rest: 0.25,
    wait: 8,
    cast: 9,
    blow: t`扑咬撕裂`,
    skill: t`雷狱三连`,
    note: t`三次闪扑各留一道雷印，仰天一啸，落雷同时劈下`,
  },
  U04: {
    hp: 480,
    speed: 3,
    body: 0.68,
    high: 1.73,
    reach: 8,
    dmg: 26,
    atk: 'magic',
    armor: 2,
    hide: 'light',
    tall: 2.1,
    rest: 0.4,
    wait: 11,
    cast: 9,
    blow: t`焊束修复`,
    skill: t`涅槃穹顶`,
    note: t`触手收拢再绽放：周围友军全部修复，敌人被电磁脉冲定住`,
  },
  U05: {
    hp: 1800,
    speed: 2.9,
    body: 1.22,
    high: 0.94,
    reach: 1.15,
    dmg: 78,
    atk: 'siege',
    armor: 9,
    hide: 'heavy',
    tall: 2.9,
    rest: 0.4,
    wait: 10,
    cast: 18,
    blow: t`双钳夹击 / 尾炮`,
    skill: t`星核裂谷`,
    note: t`四肢锚地，尾炮一发犁开裂谷，熔蓝喷柱沿裂口依次喷发`,
  },
  U06: {
    hp: 2400,
    speed: 4,
    body: 0.61,
    high: 1.73,
    reach: 1.45,
    dmg: 95,
    atk: 'normal',
    armor: 6,
    hide: 'medium',
    tall: 3.1,
    rest: 0.3,
    wait: 9,
    cast: 14,
    blow: t`光刃裁断`,
    skill: t`百刃审判`,
    note: t`十四枚金刃羽在背后排成刃轮，逐一钉死敌人，再一线突进斩断，飞羽全数归鞘`,
  },
  U07: {
    hp: 4600,
    speed: 1.6,
    body: 1.6,
    high: 2.45,
    reach: 1.6,
    dmg: 210,
    atk: 'siege',
    armor: 10,
    hide: 'heavy',
    tall: 4.95,
    rest: 0.5,
    wait: 11,
    cast: 8,
    blow: t`山岳重锤`,
    skill: t`拔山镇狱`,
    note: t`双拳插进地里，拔起一整块山岩举过头顶，抡进敌群里砸碎，岩牙一圈高过一圈`,
  },
  U08: {
    hp: 3800,
    speed: 3,
    body: 1.5,
    high: 1.87,
    reach: 2.3,
    dmg: 140,
    atk: 'magic',
    armor: 7,
    hide: 'heavy',
    tall: 5.25,
    rest: 0.5,
    wait: 13,
    cast: 17,
    blow: t`龙颚撕咬 / 星火吐息`,
    skill: t`星陨天坠`,
    note: t`振翅升空，紫焰烧过的地面长出晶簇，随后领着陨星砸落，晶冠破土再整片炸碎`,
  },
  J2: {
    hp: 11000,
    speed: 2.8,
    body: 2.3,
    high: 3.8,
    reach: 3.6,
    dmg: 230,
    atk: 'chaos',
    armor: 8,
    hide: 'hero',
    tall: 7.5,
    rest: 0.45,
    wait: 4.5,
    cast: 22,
    blow: t`苍雷重拳`,
    skill: t`苍穹歼灭炮`,
    note: t`被动「龙皇核心」：每三拳，龙核放出一次连锁雷击`,
  },
  J3: {
    hp: 11000,
    speed: 6,
    body: 2.4,
    high: 4.1,
    reach: 3.8,
    dmg: 190,
    atk: 'chaos',
    armor: 8,
    hide: 'hero',
    tall: 10,
    rest: 0.2,
    wait: 3.6,
    cast: 20,
    blow: t`裂空龙爪`,
    skill: t`天穹终焉`,
    note: t`被动「无限超载」：每放一招点亮一只翅膀，四翼全亮后，下一招化为强化版`,
  },
} as const satisfies Record<string, UnitDef>;
export type UnitId = keyof typeof UNIT;
/** The company: the eight, without the emperor. */
export const UNIT_IDS = (Object.keys(UNIT) as UnitId[]).filter((id) => id[0] === 'U');
export const isUnit = (id: string): id is UnitId => id in UNIT;

export interface UnitClip {
  readonly seconds: number;
  readonly stride?: number;
  readonly hits?: readonly number[];
  readonly at?: readonly (readonly number[])[];
}
/** Everything of the forge, bodies, halls and towers, stands this much smaller than it was modelled, so that it keeps
 *  to the sizes of the other powers (docs/rules/models.md): the ascended emperor ten metres, a trooper two or three. */
export const FORGE_SIZE = 0.72;
type Clips = Record<string, UnitClip | undefined>;
/** Everything measured in metres, `k` times as great. */
function resized(clips: Clips, k: number): Clips {
  const smaller = (c: UnitClip): UnitClip => ({
    ...c,
    ...(c.stride && { stride: c.stride * k }),
    ...(c.at && { at: c.at.map((p) => p.map((v) => v * k)) }),
  });
  return Object.fromEntries(Object.entries(clips).map(([name, c]) => [name, c && smaller(c)]));
}
const ALL = Object.fromEntries(Object.entries(CLIPS).map(([id, clips]) => [id, resized(clips, FORGE_SIZE)])) as Record<
  UnitId,
  Clips
>;
export function unitClip(id: UnitId, name: string): UnitClip {
  const c = ALL[id][name];
  if (!c) throw Error(`${id} has no clip ${name}`);
  return c;
}
/** Stretches of a clip in which the machine itself travels: from, to (s), and metres, or up to its mark. */
export const DASH: Partial<Record<UnitId, Record<string, readonly (readonly [number, number, number | 'mark'])[]>>> = {
  U01: { Skill: [[0.8, 1.12, 'mark']] },
  U02: { Skill: [[1.16, 1.62, 21]] },
  U03: {
    Attack: [[0.4, 0.56, 'mark']],
    Skill: [
      [0.47, 0.62, 'mark'],
      [0.82, 0.98, 'mark'],
      [1.18, 1.34, 'mark'],
    ],
  },
  U06: { Skill: [[1.84, 1.98, 11]] },
  U08: { Skill: [[2.4, 2.75, 'mark']] },
  J2: { Cannon: [[2.7, 4.1, -3]] },
  J3: { Attack: [[0.58, 0.72, 2]], AttackL: [[0.58, 0.72, 2]] },
};
/** What one weld and the healer's dome give back at most (life), and the share of a patient's life they aim for. */
export const MEND = { weld: { share: 0.14, most: 70 }, dome: { share: 0.45, most: 220 } } as const;
/** Seconds the drake's crown of crystal stands before it bursts. */
export const CROWN = 0.95;
