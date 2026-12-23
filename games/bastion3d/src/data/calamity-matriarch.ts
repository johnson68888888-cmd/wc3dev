// The rift crown matriarch, first of the five calamities: her body, her moves and what each of them does. Seconds of
// the clips come from tools/calamity/matriarch.mjs. Distances in metres, `share` is of one ordinary bite.
import clips from './calamity-clips.json' with { type: 'json' };

export interface CalamityClip {
  seconds: number;
  stride?: number;
  leap?: number;
  hits?: readonly number[];
  /** Metres ahead, up and to the right of her where the mouth is at each hit. */
  at?: readonly (readonly number[])[];
}
export const matriarchClip = (clip: string): CalamityClip => {
  const c = (clips.M33 as Record<string, CalamityClip>)[clip];
  if (!c) throw Error(`The matriarch has no clip ${clip}`);
  return c;
};
const WALK = matriarchClip('Walk');

export const MATRIARCH = {
  name: '裂冕渊母',
  hp: 26000,
  dmg: 150,
  speed: (WALK.stride ?? 1) / WALK.seconds,
  /** Radians a second she turns on her many legs. */
  turn: 1.15,
  /** The trunk, from `tail` behind to `head` ahead, `body` to each side. */
  trunk: { tail: -5, head: 5.4, body: 1.7 },
  sight: 45,
  rest: 0.5,
} as const;

/** A closing mouth: everything in a fan ahead of her chest. */
export const BITE = { from: 3, reach: 8.4, fan: 0.62, share: 1, sunder: 3, sunderTime: 6 } as const;
export const SWEEP = { r: 9, dead: 0.6, share: 0.9, push: 3.2, daze: 0.35 } as const;
export const SPIT = {
  far: 21,
  near: 9,
  flight: 0.72,
  r: 2.5,
  share: 0.55,
  lasts: 4,
  burn: 0.09,
  tick: 0.25,
  spread: 4.2,
} as const;
export const SIPHON = { reach: 13, fan: 0.52, pull: 2.1, share: 0.14, snap: 4, end: 1.3, heal: 0.15 } as const;
/** `lock`: second of the dive from which the way is fixed; `under`: seconds nothing of her is seen. */
export const BURROW = {
  lock: 0.95,
  under: 0.5,
  r: 3.4,
  share: 1.25,
  push: 3.4,
  daze: 0.5,
  crush: 0.8,
  wide: 2.4,
} as const;
/** The ground as her mouth. Times count from her head going in; `bite` is when it shuts. */
export const JAWS = {
  near: 15,
  far: 22,
  r: 6.6,
  throat: 2.7,
  opens: 0.42,
  open: 1.2,
  still: 1.78,
  bite: 1.92,
  share: 1.65,
  swallow: 3,
  daze: 0.4,
  /** The bud chews, the lump runs home, the bud falls in, the scar is gone. */
  chews: [2.36, 2.72],
  gulp: [2.75, 3.25],
  falls: 3.5,
  heals: 7,
  drag: 1.5,
} as const;
export const HUNGER = { full: 3, lasts: 8, bite: 1.25, rate: 1.3, leech: 0.25 } as const;
/** Wounds within one long cast, as a share of her life, that break it off. */
export const BREAK = 0.045;

export type MatriarchMove = 'Bite' | 'Sweep' | 'Spit' | 'Siphon' | 'Burrow' | 'Devour' | 'Frenzy';
export const MATRIARCH_MOVES: Record<MatriarchMove, { name: string; note: string; wait: number }> = {
  Bite: { name: '裂颚扑咬', note: '仰颈蓄力，压上全身合颚；破甲，咬死回血并积攒饥饿', wait: 0 },
  Sweep: { name: '断脊扫尾', note: '长尾先拧到一侧，再横扫半圈，击退身侧和身后', wait: 8 },
  Spit: { name: '腐髓喷潮', note: '腹中胆汁涌到喉头，连吐三团，落地成腐池', wait: 10 },
  Siphon: { name: '深喉虹吸', note: '伏地张颚，六次吸气把人拖到嘴边，最后一口咬合', wait: 14 },
  Burrow: { name: '穿城潜袭', note: '整条身子钻入地下，从目标脚下破土，再砸平前方', wait: 16 },
  Devour: { name: '五瓣葬狱', note: '头扎进地里，大地裂成五瓣巨颚，合拢吞下整片战场', wait: 34 },
  Frenzy: { name: '饥渊', note: '饥饿积满三层后狂暴 8 秒：扑咬更快更重，伤害回血', wait: 0 },
};
