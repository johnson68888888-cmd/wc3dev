// The widow awake: the crimson ancestor, off the ground on her own wings. As in calamity-widow.ts.
import { type CalamityMove, calamityClip, type Nature } from './calamity.ts';
import { WIDOW } from './calamity-widow.ts';

const WALK = calamityClip('V13', 'Walk');
/** Left claw, right claw, and both torn apart crosswise along `long` metres; the furrows go up `wait` seconds later.
 *  `runs`: how far she comes in for it. */
export const RIP = {
  reach: 17,
  fan: 1,
  share: 0.45,
  runs: 10,
  leaves: 9,
  long: 26,
  half: 4.6,
  cross: 0.9,
  wait: 0.24,
  erupts: 0.7,
} as const;
/** A lance as long as a tower is high. Through everybody on its way, and where it stands a forest of thorns opens. */
export const LANCE = { far: 38, flight: 0.13, half: 2.6, share: 1.5, r: 8.5, blooms: 0.34, forest: 1 } as const;
/** She is a river of bats from `from` to `to` seconds of the clip. */
export const SWARM = { from: 0.32, to: 1.38, long: 33, half: 5, share: 0.75, heals: 0.5, r: 8, burst: 0.9 } as const;
/**
 * Ten threads, at most `most` puppets, `high` metres up; `draws`: when they are pulled together `heap` metres ahead.
 */
export const PUPPETS = {
  reach: 25,
  fan: 1.2,
  most: 18,
  high: 2.6,
  sips: 5,
  share: 0.2,
  heals: 0.5,
  heap: 12,
  draws: [0.85, 1.76],
  r: 6.5,
  crush: 1.5,
} as const;
/** The rose under the crowd. Seconds after her arms open: `snap` her fingers, `shuts` the petals, `stakes` the court
 *  driven into it, `bursts` all of it, and she is its heart. */
export const EVERNIGHT = {
  r: 13,
  snap: 1.6,
  shuts: 1.84,
  share: 1.5,
  stakes: 2.42,
  stake: 1.7,
  bursts: 2.79,
  wave: 17,
  burst: 1.2,
} as const;
export type CrimsonMove = 'Rip' | 'Lance' | 'Swarm' | 'Puppets' | 'Banquet';
const MOVES: Record<CrimsonMove, CalamityMove> = {
  Rip: {
    name: '绯爪裂空',
    note: '振翅突进，左爪、右爪，再双爪交叉撕开；十道血痕贴地飞出去，裂沟随后炸起血棘，满层血契一并引爆',
    wait: 0,
  },
  Lance: {
    name: '血枪穿心',
    note: '掌心凝出一杆塔楼般长的血晶巨枪，全身后仰掷出，贯穿一整条线；枪落之处长出一片血棘林',
    wait: 8,
  },
  Swarm: {
    name: '夜翼狂潮',
    note: '她裹紧双翼散成数百只血色夜翼，像一条河卷过整片敌群并吸血，在尽头重新聚成人形，震开四周',
    wait: 13,
  },
  Puppets: {
    name: '提线饮宴',
    note: '十指各牵血线，把敌人像木偶一样提到半空，一边饮血一边拢成一团；双手一握，整团爆开',
    wait: 16,
  },
  Banquet: {
    name: '永夜玫瑰',
    note: '敌群脚下绽开一朵巨大的血晶玫瑰。她打一个响指，花瓣合拢成苞，倒悬的教堂像木桩一样钉进花心，花苞炸碎，她从花心振翅而出。响指之前走出花瓣就安全',
    wait: 40,
  },
};
export const CRIMSON_NATURE: Nature = {
  id: 'V13',
  name: '白夜终宴·血翼真祖',
  hp: WIDOW.hp,
  speed: (WALK.stride ?? 1) / WALK.seconds,
  turn: 2,
  trunk: { tail: -1, head: 1, body: 1.8 },
  sight: 55,
  rest: 0.3,
  close: RIP.reach * 0.6,
  scale: 0.32,
  tall: 27,
  frail: ['Lance', 'Puppets'],
  broken: { move: 'Puppets', at: 1.2 },
  moves: MOVES,
};
