// The eclipsed god's own five moves: the fire that burnt his old body is in his sword. As in calamity-eclipse.ts.
import type { CalamityMove, Nature } from './calamity.ts';
import { FALLEN_NATURE, GROWN } from './calamity-eclipse.ts';

/** Each slash sends a crescent of fire along the strip ahead; `burns`: what it leaves flares up once more. */
export const REAP = { from: 4, to: 25, half: 8, over: 0.36, share: 0.75, burns: { wait: 0.5, share: 0.3 } } as const;
/** Cuts across a circle while he is out of sight, `beat` seconds apart from `first` on; all burst at his second blow.
 *  He comes back `past` metres beyond its middle. */
export const FLASH = {
  far: 24,
  r: 9,
  past: 14,
  cuts: 8,
  first: 0.08,
  beat: 0.085,
  half: 2.2,
  share: 0.24,
  burst: 1.1,
} as const;
/** Fire leaps out of the ground and back into it along three lanes; each landing strikes a circle `r`. */
export const PYRE = {
  turns: [-0.5, 0, 0.5],
  from: 4.5,
  hop: 5.6,
  hops: 4,
  beat: 0.17,
  r: 3,
  share: 0.8,
  last: 0.5,
} as const;
/** Swords come down in a ring round the mark; at his second blow they go up again, and from `falls` on (seconds after
 * it)
 *  they strike one after the other, the last at `lasts`; he himself comes down after them. */
export const BLADES = {
  n: 10,
  r: 9,
  first: 0.12,
  beat: 0.055,
  half: 2,
  share: 0.4,
  falls: 0.5,
  lasts: 1.14,
  hit: 2.8,
  rains: 0.35,
  burst: 1.4,
} as const;
/** A sword hits this long after the fist closes. Scripts, sound and the picture share the same clock. */
export const rainAt = (i: number): number =>
  BLADES.falls + (BLADES.lasts - BLADES.falls) * (i / (BLADES.n - 1)) ** 0.65;
/** He is gone, and six shadows each cut once along a lane through the mark, `long` metres. Seconds are after he
 * vanished,
 *  `goes` seconds into the clip. Then he is back `stands` metres before the mark and cuts the air across it, `wide`
 *  metres to each side: `opens` and `shuts` are seconds after that cut. Within `deep` of the line it cuts and crushes,
 *  within `pulls` it draws them in. */
export const SEVEN = {
  goes: 0.5,
  r: 17,
  long: 34,
  aslant: 0.18,
  half: 1.6,
  strikes: [0.1, 0.34, 0.54, 0.7, 0.82, 0.88],
  share: 0.6,
  back: 1,
  stands: 16,
  cut: 1.5,
  opens: 0.26,
  shuts: 1,
  wide: 27,
  deep: 5.5,
  pulls: 14,
  drag: 9,
  severs: 1.2,
  slams: 2.2,
  high: 7.5,
  gape: 2.7,
} as const;
/** The clips in which he crosses to the mark: between which seconds, and how many metres before it he stands. */
export const VAULTS: Readonly<Record<string, readonly [from: number, to: number, ahead: number]>> = {
  Blades: [2.5, 3.25, 6],
  Seven: [0.6, 1.3, SEVEN.stands],
};
export type SunMove = 'Reap' | 'Pyre' | 'Blades' | 'Flash' | 'Seven';
const SUN_MOVES: Record<SunMove, CalamityMove> = {
  Reap: {
    name: '熔锋连斩',
    note: '左右连斩两剑，每一剑甩出一道火焰弯月，贴地飞出，烧过的地面随后再爆一次。胸口晶石点满三面后，第二道弯月更宽更重',
    wait: 0,
  },
  Pyre: { name: '地火奔流', note: '巨剑插进地里，三条火弧破土而出，一起一落向前奔去，每次落地都炸开一圈', wait: 8 },
  Blades: {
    name: '万剑葬',
    note: '十柄燃烧的巨剑从天而降，围住目标；他一握拳，剑群拔地而起，在头顶盘旋收紧，再一把接一把砸下，越来越快；最后一把由他本人握着落下，引爆全场',
    wait: 12,
  },
  Flash: {
    name: '瞬狱',
    note: '他的身影消失，敌群里连续划过八道剑光；他在敌群背后跪地收剑，所有剑痕同时炸开',
    wait: 14,
  },
  Seven: {
    name: '七影断空',
    note: '他突然消失，六道黑焰影子从不同方向高速斩穿敌群，越来越快；他在敌前现身，残焰倒卷回剑上，一记横斩切开空间，裂口撑开吸入敌人，再猛然合拢炸开',
    wait: 42,
  },
};
export const GOD_NATURE: Nature = {
  ...FALLEN_NATURE,
  name: '天穹断层·蚀星之神',
  tall: FALLEN_NATURE.tall * GROWN,
  close: 14,
  frail: ['Pyre'],
  broken: { move: 'Pyre', at: 0.6 },
  moves: SUN_MOVES,
};
