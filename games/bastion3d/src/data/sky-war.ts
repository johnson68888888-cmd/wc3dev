// The ten towers of the sky forge: what each does, how far, and when within one firing cycle; the lab page and a match
// use the same. Lengths in metres, times in seconds from the start of a cycle.
import type { AtkType } from './damage.ts';

export const TOWER = {
  T01: {
    note: '单管速射，炮管后坐复进',
    atk: 'siege',
    range: 22,
    dmg: 115,
    splash: 1.7,
    cycle: 1.35,
    fire: [0.18],
    turn: 2.6,
    speed: 46,
  },
  T02: {
    note: '预旋一秒，连射时抛壳，停火减速',
    atk: 'pierce',
    range: 20,
    dmg: 30,
    splash: 0,
    cycle: 5.2,
    fire: [0.95, 3.7],
    turn: 2.4,
    speed: 0,
  },
  T03: {
    note: '蓄力后一发贯穿整列',
    atk: 'pierce',
    range: 30,
    dmg: 165,
    splash: 0.75,
    cycle: 3.6,
    fire: [1.15],
    turn: 1.1,
    speed: 95,
  },
  T04: {
    note: '塔顶蓄电，分叉雷击并击晕',
    atk: 'magic',
    range: 18,
    dmg: 60,
    splash: 3.6,
    cycle: 2.5,
    fire: [0.95],
    turn: 0,
    speed: 0,
  },
  T05: {
    note: '三极轮流放电，每道跳五个目标',
    atk: 'magic',
    range: 17,
    dmg: 50,
    splash: 6,
    cycle: 2.1,
    fire: [0.35, 0.95, 1.55],
    turn: 0,
    speed: 0,
  },
  T06: {
    note: '三环逐级加速，一线贯穿',
    atk: 'magic',
    range: 32,
    dmg: 165,
    splash: 0.9,
    cycle: 4.2,
    fire: [1.75],
    turn: 1.2,
    speed: 0,
  },
  T07: {
    note: '四枚依次离架，弧线追踪',
    atk: 'siege',
    range: 26,
    dmg: 115,
    splash: 2.4,
    cycle: 4.4,
    fire: [0.3, 0.55, 0.8, 1.05],
    turn: 1.8,
    speed: 21,
  },
  T08: {
    note: '左右弹仓交替齐射，覆盖一片',
    atk: 'siege',
    range: 28,
    dmg: 125,
    splash: 2,
    cycle: 6,
    fire: [0.4, 2.3],
    turn: 1.4,
    speed: 17,
  },
  T09: {
    note: '起竖、点火、升空、俯冲重爆',
    atk: 'siege',
    range: 36,
    dmg: 700,
    splash: 6.4,
    cycle: 9,
    fire: [2.1],
    turn: 0.9,
    speed: 0,
  },
  T10: {
    note: '展翼三段聚能，灭世主炮犁开大地',
    atk: 'magic',
    range: 34,
    dmg: 1500,
    splash: 1.9,
    cycle: 9.5,
    fire: [3.1],
    turn: 0.7,
    speed: 0,
  },
} as const satisfies Record<
  string,
  {
    note: string;
    atk: AtkType;
    range: number;
    dmg: number;
    splash: number;
    cycle: number;
    fire: readonly number[];
    turn: number;
    speed: number;
  }
>;
export type TowerId = keyof typeof TOWER;
export const isTower = (id: string): id is TowerId => id in TOWER;

/** Rounds a second and spread (m at the target) of the storm gun. */
export const STORM_GUN = { rate: 22, spread: 0.55 } as const;
/** Seconds between two leaps of the chain, how many, and what each keeps of the blow. */
export const CHAIN = { hop: 0.075, leaps: 5, keep: 0.82 } as const;
/** Rockets a pod looses, how close together, and how wide they fall. */
export const SALVO = { rockets: 8, gap: 0.095, wide: 5.4 } as const;
/** The great missile: lift-off, turning over, dive (s), and how high it climbs. */
export const SIEGE = { lift: 1.15, over: 0.75, dive: 0.62, high: 24 } as const;
/** The dragon's cannon: how long it burns, how often it wounds, its reach, and what each patch it ploughed up does. */
export const DOOM = { lasts: 1.15, tick: 0.115, reach: 38, ember: 90 } as const;

type P3 = readonly [ahead: number, up: number, side: number];
/** Axis a barrel lifts about and its mouth, both from the foot of a tower whose turret looks ahead. */
export const MOUTH: Record<TowerId, { hinge: P3; mouths: readonly P3[] }> = {
  T01: { hinge: [1.02, 2.93, 0], mouths: [[2.95, 2.93, 0]] },
  T02: { hinge: [0.43, 2.29, 0], mouths: [[3.9, 2.91, 0]] },
  T03: { hinge: [0.64, 2.13, 0], mouths: [[4.7, 2.65, 0]] },
  T04: { hinge: [0, 0, 0], mouths: [[0, 5.42, 0]] },
  T05: {
    hinge: [0, 0, 0],
    mouths: [
      [0.5, 4.84, 1.74],
      [0, 5.43, 0],
      [0.5, 4.84, -1.74],
    ],
  },
  T06: { hinge: [-0.88, 3.48, 0], mouths: [[4.65, 3.16, 0]] },
  T07: {
    hinge: [0, 0, 0],
    mouths: [
      [1.75, 4.14, 0.55],
      [1.75, 4.11, -0.36],
      [1.75, 3.41, 0.6],
      [1.75, 3.36, -0.31],
    ],
  },
  T08: {
    hinge: [0, 3.12, 0],
    mouths: [
      [1, 3.75, 1.4],
      [1, 3.7, -1.75],
    ],
  },
  T09: { hinge: [-0.76, 3.77, 0], mouths: [[-0.11, 4.6, 0]] },
  T10: { hinge: [2.51, 5.44, 0], mouths: [[6.3, 5.44, 0]] },
};
/** Radius of the dome (m), blows it bears, seconds before it stands again, and seconds it takes to close. */
export const DOME = { r: 9.5, bears: 26, down: 3.2, close: 1.3 } as const;
