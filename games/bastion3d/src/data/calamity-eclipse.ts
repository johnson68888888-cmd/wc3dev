// The fallen emperor, third of the five calamities, and the eclipsed god he becomes: one body, one life, one sword.
// Seconds of the clips come from tools/calamity/eclipse.mjs. Distances in metres, `share` is of one ordinary blow.
import { type CalamityClip, type CalamityMove, calamityClip, type Nature } from './calamity.ts';

/** Both forms have the same clips at the same seconds. */
export const eclipseClip = (clip: string): CalamityClip => calamityClip('N01', clip);
const WALK = eclipseClip('Walk');
export const ECLIPSE = { hp: 26000, dmg: 160, wakes: 0.55 } as const;

/** Awake he is so many times his size, and his sword reaches as much farther as this leaves room for. */
export const GROWN = 1.32;

/** Each cast that hits lights one facet of the stone in his chest; with all three the next slash throws a blade. */
export const FACETS = { full: 3, share: 0.55, longer: 5, half: 0.85 } as const;
/** `breaks`: seconds after the cut at which the air he cut falls to pieces. */
export const CLEAVE = { from: 3, reach: 15.5, fan: 0.83, share: 1, breaks: 0.38, shards: 0.3, wider: 1.2 } as const;
export const reachOf = (awake: boolean): number => CLEAVE.reach * (awake ? CLEAVE.wider : 1);
/** Mirrors stand up one after the other from `from` to `to` in `over` seconds; `stand` seconds later they burst, or,
 *  once he is awake, fall back along the way they came, the farthest first. */
export const NIGHT_RIFT = {
  from: 5,
  to: 19.5,
  half: 2.1,
  over: 0.26,
  share: 1.2,
  mirrors: 7,
  stand: 0.95,
  shuts: 0.34,
  burst: 0.35,
  again: 0.55,
} as const;
/** Blades a wing throws at a time, the angle between the two wings' lanes, and how far they reach. */
export const QUILLS = { each: 4, gap: 0.17, step: 0.13, near: 9, far: 21, flight: 0.24, half: 1, share: 0.38, most: 2 };
/** He comes down `ahead` of where the point of his sword goes in. */
export const STAR_STEP = {
  near: 11,
  far: 24,
  ahead: 5,
  r: 5.6,
  share: 1.4,
  toss: 3,
  cracks: { from: 4, to: 14, half: 1.3, wait: 0.6, share: 0.45 },
} as const;
/** The seam lies on the line ahead of him. The two panes of the sky fall from it to both sides; nothing falls within
 *  `safe` metres of the seam. Seconds are after the cut. */
export const SUNDER = {
  from: 3,
  to: 26,
  half: 2,
  share: 2.2,
  safe: 1.7,
  wide: 11.5,
  hooked: 0.5,
  torn: 1.12,
  slam: 1.32,
  pane: 1.25,
  spikes: { wait: 0.6, share: 0.6 },
  warns: 1,
} as const;
export type EclipseMove = 'Cleave' | 'Rift' | 'Quills' | 'Starfall' | 'Sunder';
const ECLIPSE_MOVES: Record<EclipseMove, CalamityMove> = {
  Cleave: {
    name: '斩翼',
    note: '六翼反向一刹，巨剑横斩，地里顶出一片黑曜石断牙，随即炸碎；觉醒后剑更长，断牙炸开时喷出日冕金火。胸口晶石点满三面后，下一剑多飞出一道薄刃',
    wait: 0,
  },
  Rift: {
    name: '夜隙',
    note: '剑尖划开地面，沿线顶起两排黑曜石断岩，随后炸碎；觉醒后断岩从远到近逐根爆出金色火柱，再伤一次',
    wait: 8,
  },
  Quills: {
    name: '逆羽',
    note: '六翼从上到下依次甩出翼刃钉在地上，中间留有空隙；收招时翼刃飞回背后，再割一次',
    wait: 12,
  },
  Starfall: {
    name: '坠星步',
    note: '收翼冲天，原地炸起一圈断岩，剑尖朝下砸穿地面，落点长出黑曜石王冠；觉醒后落点喷出火柱，左右再裂开两道火缝',
    wait: 15,
  },
  Sunder: {
    name: '天穹断层',
    note: '一剑劈开大地，两侧升起黑曜石断崖，翼尖勾住崖壁向外扳倒，砸碎在两侧；第二击时中线是唯一的生路。觉醒后碎岩再次顶起，地下喷出八道日冕火柱',
    wait: 42,
  },
};
export const FALLEN_NATURE: Nature = {
  id: 'N01',
  name: '天穹断层·堕落神皇',
  hp: ECLIPSE.hp,
  speed: (WALK.stride ?? 1) / WALK.seconds,
  turn: 1.1,
  trunk: { tail: -0.8, head: 1.2, body: 1.7 },
  sight: 50,
  rest: 0.35,
  close: CLEAVE.reach * 0.7,
  tall: 18.6,
  frail: ['Rift'],
  broken: { move: 'Sunder', at: 1.7 },
  moves: ECLIPSE_MOVES,
};
export const GOD_NATURE: Nature = {
  ...FALLEN_NATURE,
  id: 'N02',
  name: '天穹断层·蚀星之神',
  tall: FALLEN_NATURE.tall * GROWN,
};
