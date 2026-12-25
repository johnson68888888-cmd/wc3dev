// The skills and passives of the horde's elites (host-troops.ts: the rank and file). The skeletons bring one swing and
// one cast each: a technique plays them on its own `beat`, so a wind-up hangs and the blow lands at once.
import { t } from '../i18n/t.ts';
import { blowAhead, blowAt, CLIP, type HostMove, type HostSkills } from './host-blows.ts';
import { ELDER_SKILLS } from './host-elders.ts';
import { TROOP_SKILLS } from './host-troops.ts';
import type { Strike } from './legion.ts';

/** Sound blades leave at `SOUND_BLADES.leave` and cross the ground at `SOUND_BLADES.speed` m/s. */
export const SOUND_BLADES = { leave: [0.6, 0.88, 1.16], speed: 17, reach: 9.4, step: 1.6 } as const;
const blade = (n: number): Strike[] =>
  Array.from({ length: 6 }, (_, k) => {
    const x = 1.4 + k * SOUND_BLADES.step;
    return blowAhead('blade', SOUND_BLADES.leave[n] + x / SOUND_BLADES.speed, x, 1, 48, { once: n + 1 });
  });

const BEHEAD: HostMove = {
  index: CLIP.cast,
  duration: 2.1,
  range: 4.5,
  fx: 'behead',
  beat: [
    [0, 0],
    [0.42, 0.28],
    [0.96, 0.32],
    [1.09, 0.475],
    [1.45, 0.56],
    [2.1, 1],
  ],
  skill: {
    name: t`断头斩`,
    amount: 150,
    cd: 8,
    text: t`举斧停顿后一斧劈下，造成 150 伤害，地面向前裂开 9 米，沿线受 90 伤害。生命低于 35% 的目标受双倍伤害。`,
  },
  events: [
    blowAt(1.09, 1.9, 150, { once: 1, low: 2 }),
    blowAhead('crack', 1.16, 6, 1.2, 90, { once: 1, low: 2 }),
    blowAhead('crack', 1.22, 7.5, 1.2, 90, { once: 1, low: 2 }),
    blowAhead('crack', 1.28, 9, 1.1, 90, { once: 1, low: 2 }),
  ],
};
const DRAG: HostMove = {
  index: CLIP.swing,
  duration: 2.1,
  range: 9,
  near: 4,
  troops: 1,
  fx: 'drag',
  beat: [
    [0, 0],
    [0.4, 0.33],
    [0.78, 0.385],
    [0.92, 0.47],
    [1.26, 0.505],
    [1.46, 0.62],
    [2.1, 1],
  ],
  skill: {
    name: t`铆链拖行`,
    amount: 90,
    cd: 11,
    text: t`甩出烧红的铁链，钩住 9 米内的一名敌人拖到身前，造成 90 伤害并定身 0.8 秒。`,
  },
  events: [blowAt(1.3, 1.2, 90, { single: 1, haul: 2.3, stop: 0.8 })],
};
const QUAKE: HostMove = {
  index: CLIP.cast,
  duration: 1.8,
  fx: 'quake',
  beat: [
    [0, 0],
    [0.36, 0.28],
    [0.68, 0.31],
    [0.8, 0.475],
    [1.2, 0.53],
    [1.8, 1],
  ],
  skill: {
    name: t`熔铆震地`,
    amount: 110,
    cd: 13,
    text: t`重斧砸地，铆钉四溅。4.6 米内的敌人受 110 伤害，被震退 3.5 米并眩晕 0.4 秒。`,
  },
  events: [blowAhead('quake', 0.8, 0.6, 4.6, 110, { push: 3.5, stop: 0.4 })],
};
const MAUL: HostMove = {
  index: CLIP.cast,
  duration: 1.75,
  fx: 'maul',
  beat: [
    [0, 0],
    [0.3, 0.24],
    [0.55, 0.285],
    [0.65, 0.355],
    [0.98, 0.56],
    [1.12, 0.635],
    [1.22, 0.695],
    [1.75, 1],
  ],
  skill: {
    name: t`双首绞杀`,
    amount: 75,
    cd: 7,
    text: t`两颗头先后咬下，每口 75 伤害，第二口撕开伤口，流血 4 秒，每秒 18 伤害。`,
  },
  events: [blowAt(0.65, 1.7, 75), blowAt(1.22, 1.7, 75, { bleed: 18 })],
};
const POUNCE: HostMove = {
  index: CLIP.swing,
  duration: 1.5,
  range: 9,
  near: 3.2,
  troops: 1,
  pick: 1,
  rush: [0.66, 0.86],
  lift: [
    [0.3, 0],
    [0.62, -0.12],
    [0.77, 1.15],
    [0.86, 0],
  ],
  fx: 'pounce',
  beat: [
    [0, 0],
    [0.36, 0.26],
    [0.64, 0.33],
    [0.78, 0.42],
    [0.9, 0.5],
    [1.5, 1],
  ],
  skill: {
    name: t`血影扑袭`,
    amount: 115,
    cd: 9,
    text: t`伏低后扑向 9 米内最远的敌人，落地造成 115 伤害、定身 0.6 秒，并流血 4 秒，每秒 18 伤害。`,
  },
  events: [blowAt(0.88, 1.7, 115, { stop: 0.6, bleed: 18 })],
};
const HOWL: HostMove = {
  index: CLIP.cast,
  duration: 1.6,
  fx: 'howl',
  beat: [
    [0, 0],
    [0.36, 0.295],
    [1.12, 0.305],
    [1.6, 0],
  ],
  skill: { name: t`猎嚎`, amount: 0, cd: 14, text: t`仰头长嚎，12 米内的猎爵、尸犬和奔袭者移动速度 +40%，持续 6 秒。` },
  events: [blowAhead('howl', 0.42, 0, 12, 0)],
};
const wail = (time: number): Strike => blowAhead('wail', time, 0, 7.6, 50, { arc: 0.72, push: 1.4, bind: 2.5 });
const WAIL: HostMove = {
  index: CLIP.cast,
  duration: 2.5,
  fx: 'wail',
  beat: [
    [0, 0],
    [0.55, 0.29],
    [0.93, 0.315],
    [1.05, 0.4],
    [1.75, 0.6],
    [2.5, 1],
  ],
  skill: {
    name: t`裂音哀嚎`,
    amount: 50,
    cd: 8,
    text: t`吸气停顿后连喷三道扇形声浪，射程 7.6 米，每道 50 伤害，推开 1.4 米并减速 40%，持续 2.5 秒。`,
  },
  events: [wail(1.1), wail(1.36), wail(1.62)],
};
const SEVER: HostMove = {
  index: CLIP.swing,
  duration: 2.05,
  fx: 'sever',
  beat: [
    [0, 0],
    [0.34, 0.29],
    [0.5, 0.33],
    [0.6, 0.41],
    [0.76, 0.33],
    [0.88, 0.41],
    [1.04, 0.33],
    [1.16, 0.41],
    [1.4, 0.55],
    [2.05, 1],
  ],
  skill: {
    name: t`碎魂音刃`,
    amount: 48,
    cd: 9,
    text: t`连出三道音刃，贯穿前方 9.4 米内的所有敌人，每道 48 伤害。`,
  },
  events: [...blade(0), ...blade(1), ...blade(2)],
};
const DIRGE: HostMove = {
  index: CLIP.cast,
  duration: 2.4,
  fx: 'dirge',
  beat: [
    [0, 0],
    [0.5, 0.29],
    [0.86, 0.315],
    [0.98, 0.42],
    [1.8, 0.6],
    [2.4, 1],
  ],
  skill: {
    name: t`寂灭之歌`,
    amount: 60,
    cd: 14,
    text: t`音环从脚下扩散两次，6.5 米内每次 60 伤害，并使英雄和牧师沉默 3 秒。`,
  },
  events: [blowAhead('dirge', 1.05, 0, 6.5, 60, { hush: 3 }), blowAhead('dirge', 1.5, 0, 6.5, 60, { hush: 3 })],
};

/**
 * Passives in numbers: the guard's hide at no health left, the hunter's pace after the bleeding, the siren's last cry.
 */
export const ELITE_PASSIVE = {
  low: 0.35,
  hide: 0.4,
  scent: 1.4,
  howl: { pace: 1.4, time: 6 },
  cry: { r: 5, amount: 110, push: 2.5 },
  bleedTime: 4,
} as const;
const pct = (share: number): number => Math.round(share * 100);
/** By actor id: what it casts besides its basic blow, the later ones first when several are ready. */
export const HOST_SKILLS: Readonly<Record<string, HostSkills>> = {
  E02: {
    height: 3.9,
    passive: { name: t`热铆`, text: t`生命越低，铆钉越红，受到的伤害越少，最多减少 ${pct(ELITE_PASSIVE.hide)}%。` },
    moves: [BEHEAD, DRAG, QUAKE],
  },
  E04: {
    height: 3.2,
    passive: { name: t`嗅血`, text: t`追击流血的敌人时，移动速度 +${pct(ELITE_PASSIVE.scent - 1)}%。` },
    moves: [MAUL, POUNCE, HOWL],
  },
  E06: {
    passive: {
      name: t`绝唱`,
      text: t`死亡时爆出最后一声尖啸，${ELITE_PASSIVE.cry.r} 米内受 ${ELITE_PASSIVE.cry.amount} 伤害并被推开 ${ELITE_PASSIVE.cry.push} 米。`,
    },
    moves: [WAIL, SEVER, DIRGE],
  },
  ...ELDER_SKILLS,
  ...TROOP_SKILLS,
};
