// The bone emperor, second of the five calamities: his body, his moves and what each of them does. Seconds of the clips
// come from tools/calamity/emperor.mjs. Distances in metres, `share` is of one ordinary blow.
import { type CalamityClip, type CalamityMove, calamityClip, type Nature } from './calamity.ts';

export const emperorClip = (clip: string): CalamityClip => calamityClip('K24', clip);
const WALK = emperorClip('Walk');
export const EMPEROR = { name: '垂骨帝君', hp: 24000, dmg: 150 } as const;

/** Bones he has listened to: `full` strokes on one body, and the next blow breaks it. */
export const TOLL = { full: 3, lasts: 6, extra: 0.5, wall: 1 } as const;
/** Two fingers, one after the other, each round its own point. From the second a crack runs on, `lane`: metres ahead
 *  of the point, half its width; seconds after the blow, and until its far end. */
export const DECREE = {
  reach: 7.6,
  r: 2.6,
  shares: [0.4, 0.6],
  lane: { from: 2.2, to: 11, half: 1.8, share: 0.35, wait: 0.07, over: 0.24 },
} as const;
/** Five claws drawn towards him along a strip from `far` to `near`, `side` metres to his left; what they heaped up
 *  `heap` metres ahead goes up `burst` seconds later. */
export const RAKE = {
  far: 13.8,
  near: 3.1,
  half: 3.2,
  side: 1.1,
  share: 1.1,
  wall: 1.8,
  pull: 12,
  until: 1.36,
  heap: 4.8,
  burst: 0.6,
  r: 3.8,
  blast: 0.6,
} as const;
/** Times in seconds from his hand going into the ground; at `lasts` the fist bursts. */
export const CAGE = {
  r: 5,
  far: 19,
  near: 10.5,
  shuts: 0.9,
  share: 0.7,
  root: 1,
  lasts: 1.75,
  burst: 0.8,
  toss: 3,
} as const;
export const CLAP = { from: 2.9, to: 15.6, half: 3, crowd: 10, share: 1.4, daze: 0.4, push: 2.2 } as const;
/** The toll that runs out from between his palms: `ahead` metres, to `r` in `over` seconds, at each of `tolls`. */
export const KNELL_WAVE = { ahead: 10.8, r: 9.4, over: 0.34, tolls: [0.1, 0.36], share: 0.3 } as const;
/** A slab `long` by `wide` (halves), its long way ahead of him; seconds from its edges being gripped. */
export const UPROOT = {
  long: 8.4,
  wide: 4.6,
  near: 14.5,
  far: 21,
  high: 7.5,
  heave: 1.46,
  slam: 2.35,
  share: 1.3,
  crush: 1.6,
  wall: 3.5,
  toss: 6,
  rim: 2.6,
  spill: 0.6,
  crumbles: 3.7,
} as const;

export type EmperorMove = 'Decree' | 'Rake' | 'Cage' | 'Knell' | 'Uproot';
const EMPEROR_MOVES: Record<EmperorMove, CalamityMove> = {
  Decree: {
    name: '指刑',
    note: '食指、中指先后凿下，第二指劈开地面，骨矛沿裂缝一路窜出；同一目标挨满三记后，下一次普攻敲碎骨头',
    wait: 0,
  },
  Rake: { name: '剔墙', note: '掌背贴地插到墙根下，五爪连人带土剔到跟前，再把这堆东西点着炸开；对建筑更狠', wait: 9 },
  Cage: {
    name: '掌中牢',
    note: '一只手插进地里，五根巨指从目标四周破土，合拢握紧，骨火憋满后把拳头整个炸开',
    wait: 14,
  },
  Knell: { name: '丧钟回掌', note: '双臂拉开到极限，猛然合掌，钟波带着骨火两次扫过地面；贴在背后是安全的', wait: 12 },
  Uproot: {
    name: '十指拔城',
    note: '双手插地，十根巨指扣住整块大地，拔起、翻面，再砸回坑里的骨火，四周炸出一圈骨矛',
    wait: 40,
  },
};
export const EMPEROR_NATURE: Nature = {
  ...EMPEROR,
  id: 'K24',
  speed: (WALK.stride ?? 1) / WALK.seconds,
  turn: 0.95,
  trunk: { tail: -1.2, head: 1.7, body: 2 },
  sight: 48,
  rest: 0.35,
  close: DECREE.reach * 0.92,
  scale: 0.68,
  tall: 14.8,
  frail: ['Cage'],
  broken: { move: 'Uproot', at: 1.7 },
  moves: EMPEROR_MOVES,
};
