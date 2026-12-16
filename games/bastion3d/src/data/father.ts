// The mourning father defends the hive. Consecutive casts share the packed attack clock.
export const FATHER_TRACK = 9;
export const CANTICLE = { bolt: 0, ribs: 1, harvest: 2, knell: 3 } as const;
export const FATHER = {
  name: '哀恸天父',
  health: 8,
  scale: 1.52,
  range: 10,
  sight: 12.5,
  pace: 1.34,
  contact: 0.55,
  drain: 0.56,
  drainCap: 95,
  home: 6.2,
} as const;
const bolt = { key: CANTICLE.bolt, name: '泣血', clip: 'Attack', seconds: 1.4, power: 1, radius: 0, share: 0 };
const ribs = {
  key: CANTICLE.ribs,
  name: '棘骨长廊',
  clip: 'Ribs',
  seconds: 2.1,
  power: 1.12,
  radius: 1.12,
  share: 0.64,
};
const harvest = {
  key: CANTICLE.harvest,
  name: '引魂归心',
  clip: 'Harvest',
  seconds: 2.4,
  power: 0.72,
  radius: 2.7,
  share: 0.65,
};
const knell = {
  key: CANTICLE.knell,
  name: '永夜葬钟',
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
export const HYMN_LENGTH = cursor;
export function verseAt(t: number): (typeof VERSES)[number] {
  for (const v of VERSES) if (t < v.end - 1e-5) return v;
  return VERSES[0];
}
