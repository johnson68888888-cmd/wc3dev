// The runaway god-body, last of the five calamities: his body, his moves and what each of them does. Steel begins every
// move and bone takes it over, so each has two waves. Seconds of the clips come from tools/calamity/engine.mjs.
// Distances in metres, `share` is of one ordinary blow.
import { type CalamityClip, type CalamityMove, calamityClip, type Nature } from './calamity.ts';

export const engineClip = (clip: string): CalamityClip => calamityClip('R01', clip);
const WALK = engineClip('Walk');
export const ENGINE = { name: '失控神躯', hp: 26000, dmg: 155 } as const;

/** The ribs close round his heart a notch with every move; at `full` the next skill has both its waves at once: what
 *  lies between them goes by `quick` times as fast, and the ram altogether `rush` times. */
export const GRIP = { full: 3, quick: 3.4, rush: 1.45 } as const;
/** The punch and the wind of it, the claw that tears the ground up, both fists. */
export const FURY = {
  reach: 10,
  jab: { from: 2.5, to: 15, half: 2.7, share: 0.7, push: 3.2 },
  rip: { from: 2, to: 13, half: 2.6, share: 0.8, toss: 3 },
  slam: { r: 6, share: 1.1, toss: 2 },
} as const;
/** Three spikes round a point, `r` from it, each biting `bite` metres round; they fly `flight` seconds. */
export const SPIKES = {
  near: 11,
  far: 25,
  r: 6.6,
  bite: 2.6,
  flight: 0.13,
  share: 0.5,
  hold: 0.9,
  crush: 1.5,
  toss: 3.4,
} as const;
/** Three passes: seconds of the clip each lasts, and how far off the straight way it goes. Between them he swings
 *  round his claw. */
export const CHARGE_THRICE = {
  passes: [
    [0.5, 0.84],
    [1.14, 1.4],
    [1.62, 1.9],
  ],
  askew: [0, 0.16, -0.24],
  past: 9,
  least: 14,
  most: 30,
  half: 4,
  shares: [0.8, 0.7, 1],
  push: 3,
  swing: 7.5,
  lash: 0.35,
} as const;
/** The plates fly out to `r`, hang, and come home; they start back `recall` seconds before the second blow. */
export const PLATES_OFF = { r: 11.5, share: 0.8, push: 3, home: 1, recall: 0.2 } as const;
/** The three beats and the fourth. The lane is shown at the second. */
export const HEARTBEATS = {
  r: 16,
  jolt: 1.6,
  daze: 0.45,
  from: 4,
  to: 50,
  half: 4.8,
  flight: 0.36,
  share: 2,
  wall: 4,
  toss: 6,
  echo: 1.4,
  back: 0.5,
  recoil: 5.5,
} as const;

export type EngineMove = 'Fury' | 'Spikes' | 'Ram' | 'Overload' | 'Beats';
const ENGINE_MOVES: Record<EngineMove, CalamityMove> = {
  Fury: {
    name: '双主之怒',
    note: '机械拳笔直轰出，拳风把人震飞；骨爪从下往上掀翻地皮；最后双拳合握砸地',
    wait: 0,
  },
  Spikes: {
    name: '断罪钢钉',
    note: '三根钢钉呈三角钉住敌群，钉子之间绷起红色血筋，一把拽紧，整块三角地连人带土勒碎',
    wait: 9,
  },
  Ram: { name: '暴走冲撞', note: '白翼喷气直线撞穿敌群，刹不住，骨爪抓地急转，再折返撞两次，一次比一次歪', wait: 13 },
  Overload: { name: '装甲过载', note: '甲片连同滚烫蒸汽一起炸飞，烧红后停半拍，从四面八方飞回身上再割一遍', wait: 11 },
  Beats: {
    name: '三声心跳',
    note: '双翼撑地，钢手捂住心口又被骨爪扯开，心跳三声，胸口轰出骨壳重弹，沿直道犁开大地，再从远到近炸回来；往两侧跑就安全',
    wait: 38,
  },
};
export const ENGINE_NATURE: Nature = {
  ...ENGINE,
  id: 'R01',
  speed: (WALK.stride ?? 1) / WALK.seconds,
  turn: 1.05,
  trunk: { tail: -1.2, head: 1.6, body: 2.4 },
  sight: 48,
  rest: 0.35,
  close: FURY.reach * 0.92,
  scale: 0.68,
  tall: 18.2,
  frail: ['Spikes'],
  broken: { move: 'Spikes', at: 0.9 },
  moves: ENGINE_MOVES,
};
/** Which pass of the ram runs at second `t`, or -1. */
export const passAt = (t: number): number => CHARGE_THRICE.passes.findIndex(([a, b]) => t >= a && t < b);
/** The shot throws him back. */
export const RECOIL = { from: engineClip('Beats').hits?.[2] ?? 2, over: 0.28, far: HEARTBEATS.recoil } as const;
