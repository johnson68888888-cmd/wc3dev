// The eclipsed god's own five moves: the sun he swallowed burns in his sword. As in calamity-eclipse.ts.
import type { CalamityMove, Nature } from './calamity.ts';
import { FALLEN_NATURE, GROWN } from './calamity-eclipse.ts';

/** Each slash sends a crescent of fire along the strip ahead; `burns`: what it leaves flares up once more. */
export const REAP = { from: 4, to: 25, half: 8, over: 0.36, share: 0.75, burns: { wait: 0.5, share: 0.3 } } as const;
/** Cuts across a circle while he is out of sight, `beat` seconds apart from `first` on; all burst at his second blow.
 *  He comes back `past` metres beyond its middle. */
export const FLASH = {
  near: 9,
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
/** Swords come down in a ring round the mark, and close on its middle `shuts` seconds after the second blow. */
export const BLADES = { n: 10, r: 9, first: 0.12, beat: 0.055, half: 2, share: 0.5, shuts: 0.2, burst: 1.5 } as const;
/** The sun hangs `ahead` of him, `r` metres wide each way. It leaves the sword at `leaves` of the clip; the rest is
 * after
 *  the cut. Its halves fall to both sides; nothing falls within `safe` metres of the seam. */
export const SUNFALL = {
  leaves: 0.9,
  ahead: 16,
  high: 24,
  r: 9.5,
  from: 3,
  to: 29,
  half: 2,
  share: 2.2,
  parts: 0.55,
  slam: 1.2,
  safe: 1.8,
  wide: 15,
  crush: 2,
  flood: { wait: 0.55, share: 0.7 },
  warns: 1.3,
} as const;
export type SunMove = 'Reap' | 'Pyre' | 'Blades' | 'Flash' | 'Fall';
const SUN_MOVES: Record<SunMove, CalamityMove> = {
  Reap: {
    name: '蚀日斩',
    note: '左右连斩两剑，每一剑甩出一道火焰弯月，贴地飞出，烧过的地面随后再爆一次。胸口晶石点满三面后，第二道弯月更宽更重',
    wait: 0,
  },
  Pyre: { name: '地火奔流', note: '巨剑插进地里，三条火弧破土而出，一起一落向前奔去，每次落地都炸开一圈', wait: 8 },
  Blades: { name: '万剑葬日', note: '十柄燃烧的巨剑从天而降，围住目标；他一握拳，所有剑同时刺向中心，炸开', wait: 12 },
  Flash: {
    name: '瞬狱',
    note: '他的身影消失，敌群里连续划过八道剑光；他在敌群背后跪地收剑，所有剑痕同时炸开',
    wait: 14,
  },
  Fall: {
    name: '一剑斩日',
    note: '剑里的太阳升上高空，他一剑把它劈成两半，两半残日向两侧砸落，熔火随后漫过地面。中线是唯一的生路',
    wait: 42,
  },
};
export const GOD_NATURE: Nature = {
  ...FALLEN_NATURE,
  id: 'N02',
  name: '天穹断层·蚀星之神',
  tall: FALLEN_NATURE.tall * GROWN,
  close: 14,
  frail: ['Pyre'],
  broken: { move: 'Fall', at: 2 },
  moves: SUN_MOVES,
};
