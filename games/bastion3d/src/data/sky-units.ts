// The machines of the sky forge and their emperor as fighters: test numbers of the lab page, in metres and seconds.
// When a blow lands within its clip, and where the fist or muzzle is then, is measured from the motions
// (sky-clips.json).
import CLIPS from './sky-clips.json' with { type: 'json' };

interface UnitDef {
  readonly hp: number;
  readonly speed: number;
  /** Radius of its body, height of its chest, and how far its blow reaches past the body. */
  readonly body: number;
  readonly high: number;
  readonly reach: number;
  readonly dmg: number;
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
    hp: 2600,
    speed: 2,
    body: 0.95,
    high: 1.9,
    reach: 1.1,
    dmg: 130,
    rest: 0.35,
    wait: 8,
    cast: 5,
    blow: '贯山直拳',
    skill: '裂地双锤',
    note: '蓄力跃起，双拳砸开三圈地壳，击晕并掀飞',
  },
  U02: {
    hp: 1100,
    speed: 6,
    body: 0.9,
    high: 3.2,
    reach: 2.2,
    dmg: 105,
    rest: 0.5,
    wait: 7,
    cast: 13,
    blow: '俯冲裂爪',
    skill: '音爆穿云',
    note: '翻滚升空，收翼低空掠过，音爆迟一拍在身后炸开',
  },
  U03: {
    hp: 1500,
    speed: 7.8,
    body: 1.15,
    high: 1.4,
    reach: 1.7,
    dmg: 95,
    rest: 0.25,
    wait: 8,
    cast: 9,
    blow: '扑咬撕裂',
    skill: '雷狱三连',
    note: '三次闪扑各留一道雷印，仰天一啸，落雷同时劈下',
  },
  U04: {
    hp: 1200,
    speed: 2.5,
    body: 0.95,
    high: 2.4,
    reach: 8,
    dmg: 60,
    rest: 0.4,
    wait: 11,
    cast: 9,
    blow: '焊束修复',
    skill: '涅槃穹顶',
    note: '触手收拢再绽放：周围友军全部修复，敌人被电磁脉冲定住',
  },
  U05: {
    hp: 3000,
    speed: 2.9,
    body: 1.7,
    high: 1.3,
    reach: 1.6,
    dmg: 150,
    rest: 0.4,
    wait: 10,
    cast: 18,
    blow: '双钳夹击 / 尾炮',
    skill: '星核裂谷',
    note: '四肢锚地，尾炮一发犁开裂谷，熔蓝喷柱沿裂口依次喷发',
  },
  U06: {
    hp: 2400,
    speed: 4,
    body: 0.85,
    high: 2.4,
    reach: 2,
    dmg: 165,
    rest: 0.3,
    wait: 9,
    cast: 14,
    blow: '光刃裁断',
    skill: '百刃审判',
    note: '十四枚金刃羽在背后排成刃轮，逐一钉死敌人，再一线突进斩断，飞羽全数归鞘',
  },
  U07: {
    hp: 7000,
    speed: 1.26,
    body: 2.2,
    high: 3.4,
    reach: 2.2,
    dmg: 320,
    rest: 0.5,
    wait: 11,
    cast: 8,
    blow: '山岳重锤',
    skill: '拔山镇狱',
    note: '双拳插进地里，拔起一整块山岩举过头顶，抡进尸潮里砸碎，岩牙一圈高过一圈',
  },
  U08: {
    hp: 6000,
    speed: 3,
    body: 2.1,
    high: 2.6,
    reach: 3.2,
    dmg: 260,
    rest: 0.5,
    wait: 13,
    cast: 17,
    blow: '龙颚撕咬 / 星火吐息',
    skill: '星陨天坠',
    note: '振翅升空，紫焰烧过的地面长出晶簇，随后领着陨星砸落，晶冠破土再整片炸碎',
  },
  J2: {
    hp: 26000,
    speed: 2.6,
    body: 3,
    high: 5.2,
    reach: 3.6,
    dmg: 620,
    rest: 0.45,
    wait: 4.5,
    cast: 22,
    blow: '苍雷重拳',
    skill: '苍穹歼灭炮',
    note: '被动「龙皇核心」：每三拳，龙核放出一次连锁雷击',
  },
  J3: {
    hp: 32000,
    speed: 6.4,
    body: 3.1,
    high: 5.6,
    reach: 3.8,
    dmg: 540,
    rest: 0.2,
    wait: 3.6,
    cast: 20,
    blow: '裂空龙爪',
    skill: '天穹终焉',
    note: '被动「无限超载」：每放一招点亮一只翅膀，四翼全亮后，下一招化为强化版',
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
const ALL: Record<UnitId, Record<string, UnitClip | undefined>> = CLIPS;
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
/** Seconds the drake's crown of crystal stands before it bursts. */
export const CROWN = 0.95;
