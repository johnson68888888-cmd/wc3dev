// The mourning father defends the hive. Consecutive casts share the packed attack clock.
import { t } from '../i18n/t.ts';

export const FATHER_TRACK = 10;
export const CANTICLE = { bolt: 0, ribs: 1, harvest: 2, knell: 3 } as const;
export const FATHER = {
  name: t`哀恸天父`,
  /** 7 m to the tips of his wings (his clock stands up to 9.2 m), the same on every difficulty. */
  scale: 3.12,
  /** What he floats in one bob of the walk, m. */
  stride: 3,
  // Centre and interpolated skin weights of the ruby in the bind pose, measured from the 2K colour atlas.
  ruby: {
    center: [0.001, 1.6193, 0.3747],
    bones: [
      ['Chest', 0.3834],
      ['Spine1', 0.4329],
      ['Spine', 0.17725],
      ['Pelvis', 0.00645],
    ],
  },
  crown: { radius: 0.74, rise: 0.47, back: 0.32 },
  sight: 12.5,
  contact: 0.55,
  drain: 0.56,
  drainCap: 95,
  home: 6.2,
} as const;
/** The last boss of 地狱 is the father with more health, the same signed spell clock as the hive hero. */
export const HELL_FATHER = {
  delay: 6,
  hp: 25600,
  power: 1.8,
  furyAt: 0.5,
  fury: 1.25,
  drainCap: 480,
} as const;
// Seconds on the same attack clock as damage. Lock ends on the toll.
export const TIME_BREAK = {
  gather: 1.62,
  lock: 0.7,
  split: 0.24,
  return: 0.44,
} as const;
const bolt = { key: CANTICLE.bolt, name: t`泣血`, clip: 'Attack', seconds: 1.4, power: 1, radius: 0, share: 0 };
const ribs = {
  key: CANTICLE.ribs,
  name: t`棘骨长廊`,
  clip: 'Ribs',
  seconds: 2.1,
  power: 1.12,
  radius: 1.12,
  share: 0.64,
};
const harvest = {
  key: CANTICLE.harvest,
  name: t`引魂归心`,
  clip: 'Harvest',
  seconds: 2.4,
  power: 0.72,
  radius: 2.7,
  share: 0.65,
};
const knell = {
  key: CANTICLE.knell,
  name: t`永夜葬钟`,
  clip: 'Knell',
  seconds: 3.6,
  power: 1.86,
  radius: 3.85,
  share: 0.68,
};
export const LAMENTS = [bolt, ribs, harvest, knell] as const;
export type Lament = (typeof LAMENTS)[number];
const order = [bolt, ribs, harvest, bolt, knell];
let cursor = 0;
export const VERSES = order.map((skill) => {
  const start = cursor;
  cursor += skill.seconds;
  return { start, hit: start + skill.seconds * FATHER.contact, end: cursor, skill };
});
export const KNELL = VERSES[VERSES.length - 1];
/** One uncut sentence, with a short pause before contact at normal speed. */
export const KNELL_WORDS = KNELL.hit - 3.36;
/** Extend the anticipation, drive through the contact key, hold the follow-through before recovery. */
export function poseBeat(key: number, phase: number): number {
  const big = key === CANTICLE.knell;
  const start = big ? 0.503 : key === CANTICLE.ribs ? 0.467 : 0.441;
  if (phase < start) return 0.412 * Math.min(1, phase / (start - 0.058));
  if (phase < FATHER.contact)
    return 0.412 + (FATHER.contact - 0.412) * ((phase - start) / (FATHER.contact - start)) ** 1.74;
  if (phase < 0.64) return FATHER.contact + (phase - FATHER.contact) * 0.45;
  return 0.5905 + ((phase - 0.64) * (1 - 0.5905)) / 0.36;
}
export const HYMN_LENGTH = cursor;
export function verseAt(t: number): (typeof VERSES)[number] {
  for (const v of VERSES) if (t < v.end - 1e-5) return v;
  return VERSES[0];
}
