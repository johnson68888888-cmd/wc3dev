// The pale widow, fourth of the five calamities: what she does under her umbrella, her pact and her retinue. What she
// does once she is awake is in calamity-crimson.ts. Seconds come from tools/calamity/widow.mjs, metres are the world's,
// `share` is of one ordinary blow.
import { type CalamityClip, type CalamityMove, calamityClip, type Nature } from './calamity.ts';

export const widowClip = (clip: string): CalamityClip => calamityClip('V12', clip);
const WALK = widowClip('Walk');
export const WIDOW = { hp: 24000, dmg: 150, wakes: 0.5 } as const;
/** Every wound of hers leaves a mark on the living; three of them are spent by her next ordinary blow. */
export const BLOOD_PACT = { full: 3, lasts: 7, share: 0.55, heals: 0.3 } as const;
/** Beads off the rim of the umbrella, `flight` seconds on their way; the first is for her mark. */
export const PARASOL = { reach: 19, fan: 0.75, most: 9, flight: 0.3, first: 1, share: 0.6 } as const;
/** Showers one after the other along the line of the crowd; thorns stand where they fell. */
export const SHOWER = {
  far: 24,
  r: 5.4,
  step: 4.2,
  first: 0.42,
  beat: 0.4,
  falls: 3,
  share: 0.55,
  thorns: 0.4,
} as const;
export const SUMMON = { ahead: 7, aside: 6.5, lasts: 16, guards: [0.55, 0.85], warlock: 1.2 } as const;
/** She comes together again `far` metres from who presses her, and the bats she left bite once. */
export const BAT_SWAP = { r: 6.5, share: 0.7, crosses: 0.6, far: 15 } as const;
/** The court hangs head down over the crowd. Seconds are after the drop leaves the rim; `snap` is her fingers, `lands`
 *  the spires, `breaks` the rest of it. */
export const VIGIL = { r: 11, snap: 1.6, lands: 2.02, breaks: 2.24, share: 2.5, wave: 14.5, burst: 1.1 } as const;
/** Lives, reaches and shares of those who serve her. */
export const BLOOD_GUARD = { hp: 1500, speed: 4.3, reach: 6.2, half: 1.1, share: 0.45, wait: 1.8 } as const;
export const WARLOCK = { hp: 900, speed: 3.6, reach: 19, share: 0.35, wait: 2, ward: 0.9, wards: 4 } as const;
export const COFFIN = { hp: 700, rises: 0.7 } as const;

export type WidowMove = 'Parasol' | 'Shower' | 'Summon' | 'Swap' | 'Banquet';
const MOVES: Record<WidowMove, CalamityMove> = {
  Parasol: {
    name: '伞下红',
    note: '伞轻轻一转，伞缘甩出一串血珠，半空凝成晶针钉进敌人。带满三层血契的目标会被引爆，她借此回血',
    wait: 0,
  },
  Shower: { name: '绯雨', note: '魔伞上翻，血雨斜落三阵，落点长出血晶荆棘再碎开', wait: 9 },
  Summon: {
    name: '血宴召唤',
    note: '石棺破土立起，两名持剑近卫和一名术士从血里站起来，都会作战也会阵亡；毁掉石棺会中断未完成的召唤',
    wait: 20,
  },
  Swap: { name: '换影', note: '整个人散成血影，咬过身边的敌人，在石棺旁重新聚拢', wait: 13 },
  Banquet: {
    name: '白夜终宴',
    note: '一滴血反向升空，凝成倒悬的血晶教堂。她打一个响指，尖塔先刺穿地面，殿身随后崩碎；响指之前走出影子就安全',
    wait: 40,
  },
};
export const PALE_NATURE: Nature = {
  id: 'V12',
  name: '白夜终宴·白夜遗后',
  hp: WIDOW.hp,
  speed: (WALK.stride ?? 1) / WALK.seconds,
  turn: 1.6,
  trunk: { tail: -1.5, head: 0.8, body: 1.9 },
  sight: 50,
  rest: 0.6,
  close: PARASOL.reach * 0.7,
  scale: 0.32,
  tall: 24,
  frail: ['Summon', 'Shower'],
  broken: { move: 'Banquet', at: 1.5 },
  moves: MOVES,
};
