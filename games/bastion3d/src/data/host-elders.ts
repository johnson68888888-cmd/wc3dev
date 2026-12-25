// What the two elders of the horde do besides their basic blow: the corrupted prelate (C01), who leads night waves, and
// the brood mother (C02), who holds the camps and the nests.
import { t } from '../i18n/t.ts';
import { blowAhead, blowAt, CLIP, HOST_AILMENT, type HostMove, type HostSkills } from './host-blows.ts';

const SUNFALL: HostMove = {
  index: CLIP.cast,
  duration: 2.5,
  range: 10,
  fx: 'sunfall',
  beat: [
    [0, 0],
    [0.4, 0.27],
    [1.08, 0.42],
    [1.2, 0.475],
    [1.65, 0.6],
    [2.5, 1],
  ],
  skill: {
    name: t`陨日`,
    amount: 105,
    cd: 9,
    text: t`举杖召来一轮熔日，停顿后砸向 10 米内的目标。2.8 米内受 105 伤害，被震退 2.5 米并眩晕 0.5 秒，落点燃烧 3 秒，每 0.5 秒 14 伤害。`,
  },
  events: [blowAt(1.42, 2.8, 105, { push: 2.5, stop: 0.5, pool: 14, fire: 1 })],
};
const FIREWAVE: HostMove = {
  index: CLIP.swing,
  duration: 2,
  range: 8.5,
  fx: 'firewave',
  beat: [
    [0, 0],
    [0.34, 0.3],
    [0.76, 0.4],
    [0.87, 0.47],
    [1.35, 0.6],
    [2, 1],
  ],
  skill: {
    name: t`焚野火浪`,
    amount: 85,
    cd: 11,
    text: t`一杖砸地，火浪贴地向前翻滚 9 米，沿途每个目标受 85 伤害并被推开 1.5 米。`,
  },
  events: Array.from({ length: 6 }, (_, k) =>
    blowAhead('wave', 0.87 + k * 0.09, 2.2 + k * 1.36, 1.7, 85, { once: 1, push: 1.5 }),
  ),
};
const PYRE: HostMove = {
  index: CLIP.cast,
  duration: 2.3,
  fx: 'pyre',
  beat: [
    [0, 0],
    [0.35, 0.27],
    [0.9, 0.42],
    [1, 0.475],
    [1.55, 0.6],
    [2.3, 1],
  ],
  skill: {
    name: t`炎狱环葬`,
    amount: 75,
    cd: 14,
    text: t`顿杖引爆地火，火柱分两圈向外升起。3.2 米内和 3.2 至 6.4 米各受 75 伤害，被推开 1.2 米。`,
  },
  events: [
    blowAhead('pyre', 1.02, 0, 3.2, 75, { push: 1.2 }),
    blowAhead('pyre', 1.3, 0, 6.4, 75, { inner: 3.2, push: 1.2 }),
  ],
};

const FLURRY: HostMove = {
  index: CLIP.swing,
  duration: 2.1,
  fx: 'flurry',
  beat: [
    [0, 0],
    [0.3, 0.3],
    [0.62, 0.42],
    [0.7, 0.47],
    [0.82, 0.56],
    [0.94, 0.47],
    [1.06, 0.56],
    [1.18, 0.47],
    [1.3, 0.56],
    [1.5, 0.62],
    [2.1, 1],
  ],
  skill: {
    name: t`六刃乱舞`,
    amount: 28,
    cd: 8,
    text: t`背上镰肢左右交替连刺六下，每下 28 伤害并破甲 1 点，最后一下撕开伤口，流血 4 秒，每秒 14 伤害。`,
  },
  events: [0.7, 0.82, 0.94, 1.06, 1.18, 1.3].map((time, k) =>
    blowAhead('stab', time, 2.2, 1.5, 28, k === 5 ? { sunder: 1, bleed: 14 } : { sunder: 1 }),
  ),
};
const SNARL: HostMove = {
  index: CLIP.cast,
  duration: 2.2,
  range: 9,
  near: 3.4,
  troops: 1,
  fx: 'snarl',
  beat: [
    [0, 0],
    [0.35, 0.27],
    [0.76, 0.4],
    [0.86, 0.45],
    [1.18, 0.57],
    [1.32, 0.66],
    [1.6, 0.77],
    [2.2, 1],
  ],
  skill: {
    name: t`缚喉蛛丝`,
    amount: 45,
    cd: 10,
    text: t`双掌射出蛛丝，缠住 9 米内的目标和它身边 1.6 米的敌人，一把拖到身前，造成 45 伤害并定身 0.9 秒。`,
  },
  events: [blowAt(1.2, 1.6, 45, { haul: 2.2, stop: 0.9, sunder: 1 })],
};
const DESCEND: HostMove = {
  index: CLIP.swing,
  duration: 1.8,
  range: 9,
  near: 3.2,
  troops: 1,
  pick: 1,
  rush: [0.6, 0.86],
  lift: [
    [0.3, 0],
    [0.58, -0.1],
    [0.74, 2.1],
    [0.86, 0],
  ],
  fx: 'descend',
  beat: [
    [0, 0],
    [0.36, 0.3],
    [0.62, 0.38],
    [0.8, 0.43],
    [0.88, 0.47],
    [0.96, 0.56],
    [1.25, 0.6],
    [1.8, 1],
  ],
  skill: {
    name: t`坠网猎杀`,
    amount: 80,
    cd: 12,
    text: t`跃向 9 米内最远的敌人，双镰钉下并铺开蛛网。2.2 米内受 80 伤害，定身 0.4 秒，之后减速 40%，持续 2.5 秒。`,
  },
  events: [blowAt(0.88, 2.2, 80, { stop: 0.4, bind: 2.5, sunder: 1 })],
};

export const ELDER_SKILLS: Readonly<Record<string, HostSkills>> = {
  C01: {
    passive: { name: t`余烬不熄`, text: t`陨日砸过的地面继续燃烧，站在火里的敌人不断受伤。` },
    blow: { fx: 'sunstrike' },
    moves: [SUNFALL, FIREWAVE, PYRE],
  },
  C02: {
    passive: {
      name: t`蚀甲毒镰`,
      text: t`技能每命中一次，目标护甲减 1，最多减 ${HOST_AILMENT.sunder.most}，持续 ${HOST_AILMENT.sunder.time} 秒。`,
    },
    blow: { fx: 'pierce' },
    moves: [FLURRY, SNARL, DESCEND],
  },
};
