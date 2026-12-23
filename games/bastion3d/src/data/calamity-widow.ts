// The pale widow, fourth of the five calamities: what she does under her umbrella, her pact and her retinue. What she
// does once she is awake is in calamity-crimson.ts. Seconds come from tools/calamity/widow.mjs, metres are the world's,
// `share` is of one ordinary blow.
import { type CalamityClip, type CalamityMove, calamityClip, type Nature } from './calamity.ts';

export const widowClip = (clip: string): CalamityClip => calamityClip('V12', clip);
const WALK = widowClip('Walk');
export const WIDOW = { hp: 24000, dmg: 150, wakes: 0.5 } as const;
/** Every wound of hers leaves a mark on the living; three of them are spent by her next ordinary blow. */
export const BLOOD_PACT = { full: 3, lasts: 7, share: 0.55, heals: 0.3 } as const;
/** Her bare hand: across, back, and shut; what it left in the ground bursts as it shuts. */
export const TALONS = { from: 2, reach: 17, fan: 0.95, share: 0.42, opens: 0.75 } as const;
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
/** Three coffins side by side before her. Seconds after she raised her hand: when they stand, when all three lids fall,
 *  and who is in which, from her left to her right. */
export const SUMMON = {
  ahead: 12,
  aside: 7.4,
  stand: 0.42,
  lids: 0.62,
  lasts: 18,
  who: ['R22', 'R25', 'R21'],
} as const;
/** She comes together again `far` metres from who presses her, and the bats she left bite once. */
export const BAT_SWAP = { r: 6.5, share: 0.7, crosses: 0.6, far: 15 } as const;
/** The court hangs head down over the crowd. Seconds are after the drop leaves the rim; `snap` is her fingers, `lands`
 *  the spires, `breaks` the rest of it. */
export const VIGIL = { r: 11, snap: 1.6, lands: 2.02, breaks: 2.24, share: 2.5, wave: 14.5, burst: 1.1 } as const;
export const COFFIN = { hp: 900 } as const;

export type WidowMove = 'Talons' | 'Shower' | 'Summon' | 'Swap' | 'Banquet';
const MOVES: Record<WidowMove, CalamityMove> = {
  Talons: {
    name: '绯爪',
    note: '空着的那只手长出血晶长爪，横撕一爪、反撕一爪，再握紧拳头：留在地上和伤口里的血晶同时炸开。带满三层血契的目标会被引爆，她借此回血',
    wait: 0,
  },
  Shower: { name: '绯雨', note: '魔伞上翻，血雨斜落三阵，落点长出血晶荆棘再碎开', wait: 9 },
  Summon: {
    name: '血宴召唤',
    note: '她抬手，三口石棺在面前同时破土，棺盖同时落下，血剑近卫、血术士和血镰行刑官一起走出来，各有绝技；毁掉石棺会中断还没走出来的那一个',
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
  close: TALONS.reach * 0.62,
  scale: 0.32,
  tall: 24,
  frail: ['Summon', 'Shower'],
  broken: { move: 'Banquet', at: 1.5 },
  moves: MOVES,
};
