// The emperor of the pale wings, a world boss in two forms: his great moves, in the order he uses them.
import { t } from '../i18n/t.ts';
export type FormId = 'J2' | 'J3';
interface Move {
  /** Its clip. */
  readonly clip: string;
  readonly name: string;
  /** Metres of ground between him and his mark at which it still makes sense. */
  readonly near: number;
  readonly note: string;
}
export const MOVES = {
  J2: [
    { clip: 'Clap', name: t`龙翼轰击`, near: 9, note: t`双翼后张到极限，向前猛合，月牙风墙把整片敌群推飞` },
    { clip: 'Breath', name: t`天穹龙息`, near: 11, note: t`仰首吸气，龙息从左扫到右，烧过的地面随后逐处炸开` },
    {
      clip: 'Cannon',
      name: t`苍穹歼灭炮`,
      near: 24,
      note: t`双爪锚地，双翼合成炮轨，三道聚能环逐级锁定，胸口龙核贯穿全场`,
    },
  ],
  J3: [
    {
      clip: 'Dive',
      name: t`坠星`,
      near: 24,
      note: t`振翅冲出天外，自己化作一颗星砸下来，地壳一圈圈掀翻，只剩一座发光的琉璃坑`,
    },
    {
      clip: 'Verdict',
      name: t`天穹审判`,
      near: 20,
      note: t`四翼的光汇成一柄巨剑，一剑劈到底，两边的大地整片掀起，裂缝从近到远连环喷发，随后合拢`,
    },
    {
      clip: 'Invert',
      name: t`引力倒转`,
      near: 14,
      note: t`把整块地面连根拔起，浮岛和敌群绕着深坑旋转，再一把按回坑里`,
    },
    {
      clip: 'End',
      name: t`天穹终焉`,
      near: 13,
      note: t`摘尽满天星辰，单手托起一轮越来越大的太阳，一掌按到地上，碾着敌群滚过去，最后猛按一记，大地炸飞`,
    },
  ],
} as const satisfies Record<FormId, readonly Move[]>;
export const isForm = (id: string): id is FormId => id === 'J2' || id === 'J3';
/** Second of the first form's last clip at which the second begins to show through, by its own first clip's zero. */
export const SWAP = 2.7;
/** Share of his life at which the first form gives way. */
export const TURNS = 0.45;
/** The second form's claw: raised by, lands at, is out of the ground at (s); how far before him it comes down (m). */
export const MAUL = { raised: 0.58, lands: 0.72, out: 1.16, arm: 8.6 } as const;
/** The falling star: he is gone, he is there. */
export const STARFALL = { leave: 0.55, strike: 2.5 } as const;
/**
 * The one sword: seconds it is drawn and falls; its length, where the cut begins, how long that is, when it begins to
 * erupt and when it shuts.
 */
export const VERDICT = { drawn: 0.7, falls: 2.15, blade: 38, from: 3, long: 34, bursts: 0.5, shuts: 1.15 } as const;
/** Gravity turned over: from when until when, how wide, and how far the field turns meanwhile (radians). */
export const INVERT = { lift: 0.8, down: 2.75, r: 9.5, turns: 1.5 } as const;
/** Seconds of the last skill: the night opens, stops, feeds the sun; he bears it down, it lands, is driven in. The
 * sun's
 *  radius, how far before him it rolls, and how far it rolls (m). */
export const END = {
  night: 1.15,
  still: 2.5,
  press: 3,
  cast: 4.3,
  land: 4.74,
  burst: 6.02,
  r: 15,
  sun: 4.4,
  arm: 7.2,
  rolls: 9,
} as const;
/** The cannon's beam: when, how long, how far. */
export const CANNON = { at: 2.7, lasts: 1.4, long: 44 } as const;
