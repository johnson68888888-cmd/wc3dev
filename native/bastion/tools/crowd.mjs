// The four of the crowd with a craft of their own: unit rows and the rule of how they burst, ram and raise the dead,
// taken from the web game. tools/horde.mjs writes them, tools/barracks.mjs bakes their bodies.
import * as T from 'three';
import { getModel } from '../../../experiments/godot-siege/baker.mjs';

/** What each grows from in the web game, and its cell in the picture of portraits. */
export const CROWD = {
  bloat: { like: 'walker-a', icon: ['portraits-units', 5, 5, 13] },
  ram: { like: 'walker-a', icon: ['portraits-units', 5, 5, 14] },
  breaker: { like: 'fatty', icon: ['portraits-units', 5, 5, 22] },
  witch: { like: 'walker-a', icon: ['siege2', 4, 1, 1] },
};
/** Half the width of the body as it walks. The web game gives the ram a soldier's 0.34, so that rams stood in each other. */
const GIRTH = { ram: 0.635 };
async function tall(key) {
  const box = new T.Box3().setFromObject((await getModel(`models/${key}`)).scene);
  return box.max.y - box.min.y;
}
export async function crowdUnits(web, rows) {
  const { SPECIAL_STATS } = await web('foe-stats');
  const { RAM } = await web('ram');
  return Promise.all(
    Object.entries(CROWD).map(async ([key, { like, icon }]) => {
      const base = rows.find((u) => u.key === `core:${like}`);
      const s = SPECIAL_STATS[key];
      return {
        ...base,
        ...{ key: `core:${key}`, art: key, role: key, name: s.name, icon, warm: false },
        ...{ hp: s.hp, armor: s.armor, body: GIRTH[key] ?? s.body, damage: s.dmg, bdmg: s.bdmg, speed: s.spd },
        ...{ range: s.range, rate: s.rate, shield: `core:${s.armorType}`, attack: `core:${s.atkType}` },
        scale: base.scale.map((v) => +(v * (key === 'ram' ? RAM.sc : 1)).toFixed(4)),
        height: +(await tall(key)).toFixed(4),
      };
    }),
  );
}
export async function crowdRule(web, buildings, heard) {
  const [{ BLOAT }, { BREAKER }, { RAM }] = [await web('bloat'), await web('breaker'), await web('ram')];
  const [{ WITCH }, { SPECIAL_STATS }] = [await web('siege'), await web('foe-stats')];
  const { BLD_MATERIAL } = await web('material');
  return {
    bloat: {
      unit: 'core:bloat',
      from: BLOAT.from,
      share: BLOAT.share,
      r: BLOAT.r,
      amount: BLOAT.dmg,
      sound: heard('cast-poison'),
    },
    breaker: {
      unit: 'core:breaker',
      ...{ from: BREAKER.from, share: BREAKER.share, max: BREAKER.max, per: BREAKER.per },
      ...{ r: BREAKER.radius, site: BREAKER.building, amount: BREAKER.soldier },
      sound: heard('cast-breaker'),
    },
    ram: {
      unit: 'core:ram',
      ...{ from: RAM.from, share: RAM.share },
      times: RAM.woodMul,
      wood: buildings.filter((b) => BLD_MATERIAL[b.slice(5)] === 'wood'),
    },
    witch: {
      unit: 'core:witch',
      ...{ from: WITCH.from, max: WITCH.max },
      ...{ r: SPECIAL_STATS.witch.range, every: SPECIAL_STATS.witch.rate },
      ...{ count: WITCH.count, most: WITCH.limit },
      sound: heard('cast-summon'),
    },
  };
}
