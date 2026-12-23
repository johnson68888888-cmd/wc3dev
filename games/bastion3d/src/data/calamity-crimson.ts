// The widow awake: the crimson ancestor, off the ground on her own wings. As in calamity-widow.ts.
import { type CalamityMove, calamityClip, type Nature } from './calamity.ts';
import { WIDOW } from './calamity-widow.ts';

const WALK = calamityClip('V13', 'Walk');
/** Three stabs along one line, and every wound opens as the blade is wiped. `runs`: how far she comes in for it. */
export const THRUST = { from: 1, to: 21, half: 1.7, share: 0.42, opens: 0.6, runs: 9, leaves: 11 } as const;
/** Both wings clap together `heap` metres ahead, and tear apart `bursts` seconds later. */
export const REND = { reach: 17, fan: 1.25, heap: 9, share: 0.8, draws: [0.5, 0.8], r: 7.5, burst: 1.25 } as const;
/** She goes from `from` to `to` seconds of the clip along `long` metres; then the two waves fall outwards. */
export const HUNT = { from: 0.62, to: 1.34, long: 34, half: 2.6, share: 1.1, wide: 9, wave: 0.85, falls: 0.3 } as const;
/** Threads out of at most `most` of them; she drinks `sips` times before they snap. */
export const DRINK = { reach: 24, most: 16, sips: 4, share: 0.22, heals: 0.5, snap: 1.3 } as const;
/** The second court comes up under the first. Seconds after the drop, as in VIGIL; `heart` is she herself. */
export const FANGS = { r: 12.5, bites: 2.34, share: 1.9, heart: 2.61, burst: 0.9, wave: 15 } as const;
export type CrimsonMove = 'Thrust' | 'Rend' | 'Hunt' | 'Drink' | 'Banquet';
const MOVES: Record<CrimsonMove, CalamityMove> = {
  Thrust: {
    name: '送葬三刺',
    note: '振翅突进，三剑快到只剩红线；收剑一瞬，伤口同时绽开血晶，满层血契一并引爆',
    wait: 0,
  },
  Rend: { name: '裂翼', note: '双翼高张，翼爪从两侧向前合扑，把敌人扫成一堆；随后猛地张开，整堆炸散', wait: 8 },
  Hunt: { name: '猩红掠食', note: '冲上高空，收翼俯冲，贴地掠过整片敌群；身后拉起两道血浪，向两侧拍倒', wait: 13 },
  Drink: {
    name: '饮宴',
    note: '每个敌人胸口抽出一根血线连到剑上，她一寸寸拉回并回血；血线绷断，敌人同时爆开',
    wait: 16,
  },
  Banquet: {
    name: '白夜终宴',
    note: '倒悬教堂砸下，地底再冲出第二座，上下尖塔像獠牙咬合；她从碎裂的殿心振翅冲出。响指之前走出影子就安全',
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
  close: THRUST.to * 0.6,
  scale: 0.32,
  tall: 27,
  frail: ['Drink'],
  broken: { move: 'Drink', at: 1.2 },
  moves: MOVES,
};
