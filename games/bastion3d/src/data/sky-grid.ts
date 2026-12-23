// The sky forge's works in the player's hands: six power plants and ten towers, what each costs, makes or draws, and
// what must be held to raise it. Their weapons are sky-war.ts, their machines stand as the models do: `w` across the
// front, `depth` behind it. One power grid covers the map (sky/grid.ts).
import { currentLang, t } from '../i18n/t.ts';
import type { AtkType } from './damage.ts';
import type { MechDef } from './def-shape.ts';
import { SALVO, STORM_GUN, TOWER, type TowerId } from './sky-war.ts';

/** Current the shrine gives while it is held. */
export const SHRINE_POWER = 30;
/** Seconds a machine that was cut off stays off at least. */
export const CUT_FOR = 5;
/** Whom a shortage spares longest; within one group the one built first. */
export const KEEP = ['P06', 'tower', 'P05', 'P03', 'P04'] as const;

const joinText = (parts: readonly string[]): string => parts.join(currentLang() === 'en' ? ' ' : '');

/** The repair station: its reach (m) and the share of a life it gives back each second, less while under fire. */
export const MENDER = { r: 12, heal: 0.01, hurt: 0.5 } as const;
/** The overloader: its reach (m), how much faster the towers fire, for how long, and the wait after it began (s). */
export const OVERLOAD = { r: 14, rush: 1.5, lasts: 10, wait: 45 } as const;
/** The grid generator: reach of one alone and of a line between two (m), seconds between shocks, what a shock costs
 *  and what it leaves of a walker's pace for `slowed` seconds. */
export const SHOCK = { r: 6, line: 17, wide: 1.5, tick: 0.5, dmg: 14, pace: 0.65, slowed: 1.2 } as const;
/** The shield: its reach (m), what it takes, the quiet it needs (s) before it regains `mend` of itself a second, and
 *  the seconds a broken one is gone. */
export const WARD = { r: 9.5, bears: 2500, calm: 6, mend: 0.02, down: 45, close: 1.3 } as const;

const MENDS = joinText([
  t`${MENDER.r} 米内的机械单位、机械塔和电力设施每秒恢复 ${MENDER.heal * 100}% 生命，正在挨打的减半。`,
  t`多座不叠加。`,
]);
const RUSHES = joinText([
  t`启动后 ${OVERLOAD.r} 米内的机械塔攻速提高 ${Math.round((OVERLOAD.rush - 1) * 100)}%。`,
  t`持续 ${OVERLOAD.lasts} 秒，冷却 ${OVERLOAD.wait} 秒。`,
  t`多座不叠加。`,
]);
const SHOCKS = joinText([
  t`电击 ${SHOCK.r} 米内的敌人，每秒 ${SHOCK.dmg / SHOCK.tick} 点，减速 ${Math.round((1 - SHOCK.pace) * 100)}%。`,
  t`两座相距 ${SHOCK.line} 米内会连成电网。首领不会被减速。`,
]);
const WARDS = joinText([
  t`${WARD.r} 米护罩先替建筑和单位承受伤害，可吸收 ${WARD.bears} 点。敌人仍能走进来。`,
  t`${WARD.calm} 秒没挨打后每秒恢复 ${WARD.mend * 100}%，打破后 ${WARD.down} 秒重启。`,
]);

const works = { armor: 3, terr: 9, sight: 14 } as const;
const PLANTS = {
  'steam-plant': {
    ...works,
    name: t`蒸汽发电厂`,
    w: 6,
    depth: 10,
    h: 7.3,
    hp: 4000,
    gold: 200,
    wood: 150,
    bt: 16,
    mech: { id: 'P01', power: 20, tier: 'basic' },
    note: t`为全图的机械设施供电。`,
  },
  'storm-reactor': {
    ...works,
    name: t`雷霆反应炉`,
    w: 11,
    depth: 9,
    h: 9.6,
    hp: 7000,
    gold: 500,
    wood: 250,
    bt: 28,
    mech: { id: 'P02', power: 60, tier: 'high' },
    note: t`高级供电，每点电力更便宜，也更省地。`,
  },
  'repair-station': {
    ...works,
    name: t`电磁维修站`,
    w: 11,
    depth: 10,
    h: 7.3,
    hp: 2000,
    gold: 300,
    wood: 200,
    bt: 20,
    mech: { id: 'P03', power: -10, tier: 'basic' },
    note: MENDS,
  },
  overloader: {
    ...works,
    name: t`超载装置`,
    w: 9,
    depth: 8,
    h: 6,
    hp: 2000,
    gold: 400,
    wood: 200,
    bt: 24,
    mech: { id: 'P04', power: -15, tier: 'dragon', cap: 2 },
    note: RUSHES,
  },
  'shock-pylon': {
    ...works,
    name: t`电网发生器`,
    w: 4,
    depth: 3,
    h: 6.9,
    hp: 1000,
    gold: 120,
    wood: 80,
    bt: 8,
    mech: { id: 'P05', power: -6, tier: 'high' },
    note: SHOCKS,
  },
  'aegis-spire': {
    ...works,
    name: t`苍穹护盾塔`,
    w: 5,
    depth: 5,
    h: 9.8,
    hp: 2500,
    gold: 600,
    wood: 300,
    bt: 30,
    mech: { id: 'P06', power: -20, tier: 'dragon', cap: 2 },
    note: WARDS,
  },
} as const;

/** Shots one firing cycle looses. */
const shots = (id: TowerId): number => {
  const [from, to] = TOWER.T02.fire;
  if (id === 'T02') return Math.round((to - from) * STORM_GUN.rate);
  return TOWER[id].fire.length * (id === 'T08' ? SALVO.rockets : 1);
};
interface Arms {
  name: string;
  w: number;
  h: number;
  hp: number;
  gold: number;
  wood: number;
  bt: number;
  use: number;
  note: string;
}
function gun(id: TowerId, tier: MechDef['tier'], { use, ...arms }: Arms, cap?: number) {
  const { range, dmg, splash, cycle, atk } = TOWER[id];
  return {
    ...arms,
    armor: 3,
    terr: 11,
    sight: Math.max(20, range),
    range,
    dmg,
    atkType: atk as AtkType,
    rate: Math.round((cycle / shots(id)) * 100) / 100,
    splash,
    mech: { id, power: -use, tier, cap },
  };
}
const GUNS = {
  'mech-cannon': gun('T01', 'basic', {
    ...{ name: t`机械炮塔`, w: 4, h: 4.1, hp: 1500, gold: 180, wood: 100, bt: 12, use: 4 },
    note: t`炮弹小范围溅射。`,
  }),
  'storm-gun': gun('T02', 'basic', {
    ...{ name: t`六管风暴机炮`, w: 4, h: 4, hp: 2000, gold: 320, wood: 140, bt: 16, use: 8 },
    note: t`预转后持续扫射，专打单个目标。`,
  }),
  'sabot-gun': gun('T03', 'basic', {
    ...{ name: t`重型穿甲炮`, w: 4, h: 3.6, hp: 2000, gold: 300, wood: 160, bt: 16, use: 8 },
    note: t`一发贯穿整列敌人。`,
  }),
  'rocket-rack': gun('T07', 'basic', {
    ...{ name: t`火箭塔`, w: 5, h: 5.1, hp: 2000, gold: 380, wood: 200, bt: 18, use: 10 },
    note: t`四枚火箭追踪不同目标。`,
  }),
  'thunder-spire': gun('T04', 'high', {
    ...{ name: t`雷电塔`, w: 4, h: 5.9, hp: 2100, gold: 260, wood: 140, bt: 16, use: 8 },
    note: t`分叉雷击，并击晕 0.3 秒。`,
  }),
  'chain-spire': gun('T05', 'high', {
    ...{ name: t`连锁闪电塔`, w: 5, h: 6.1, hp: 2400, gold: 420, wood: 180, bt: 20, use: 12 },
    note: t`每道闪电跳五个目标。`,
  }),
  'rail-lance': gun('T06', 'high', {
    ...{ name: t`聚能电磁炮`, w: 4, h: 4.6, hp: 2500, gold: 520, wood: 240, bt: 22, use: 14 },
    note: t`三环加速，一线贯穿，并击晕 0.3 秒。`,
  }),
  'rain-battery': gun('T08', 'high', {
    ...{ name: t`暴雨火箭阵列`, w: 5, h: 4.6, hp: 2500, gold: 560, wood: 260, bt: 24, use: 16 },
    note: t`左右弹仓齐射 16 枚，覆盖一片。`,
  }),
  'siege-launcher': gun('T09', 'high', {
    ...{ name: t`破城重型导弹`, w: 6, h: 6.1, hp: 3000, gold: 650, wood: 300, bt: 28, use: 18 },
    note: t`升空后俯冲，重爆一大片。`,
  }),
  'dragon-wrath': gun(
    'T10',
    'dragon',
    {
      ...{ name: t`龙皇天罚塔`, w: 8, h: 9.2, hp: 5600, gold: 1200, wood: 500, bt: 45, use: 30 },
      note: t`主炮犁开一整条地面，落点继续爆燃。`,
    },
    1,
  ),
} as const;
export const MECH_TABLE = { ...PLANTS, ...GUNS };
export type MechKey = keyof typeof MECH_TABLE;
export const GUN_KEYS = Object.keys(GUNS) as (keyof typeof GUNS)[];
export const PLANT_KEYS = Object.keys(PLANTS) as (keyof typeof PLANTS)[];
export const MECH_KEYS: readonly MechKey[] = [...PLANT_KEYS, ...GUN_KEYS];
export const isMech = (key: string): key is MechKey => Object.hasOwn(MECH_TABLE, key);
