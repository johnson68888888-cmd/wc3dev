// Convert keyed tables once. Saves and draw packets use stable numeric indexes for the ordered sets.
import {
  AFFIX,
  AFFIX_KEYS,
  AFFIX_ROLL,
  AFFIX_TIERS,
  ATTR_ROLL,
  GEAR,
  GEAR_KEYS,
  GEAR_SLOTS,
  MELEE_POOL,
  SLOT_NAME,
  SLOT_POOL,
} from '../../../games/bastion3d/src/data/affixes.ts';
import { AWAKENING, WAVE } from '../../../games/bastion3d/src/data/awakening.ts';
import {
  COMBINE,
  GEM_SKILLS,
  GEM_VALUES,
  LEGION,
  MAT_KEYS,
  MATS,
  PROMOTE,
  REROLL,
  SALVAGE,
  SALVAGE_BAG,
  SALVAGE_BONUS,
  UPGRADE,
} from '../../../games/bastion3d/src/data/forge.ts';
import { BLOODBLADE, GROWTH } from '../../../games/bastion3d/src/data/growth.ts';
import { HERO, HERO_KINDS } from '../../../games/bastion3d/src/data/hero.ts';
import { ARMY_BUFF, IDEF, ITEM_CD_GROUPS, MELEE_WEAPON, SHOP_ORDER } from '../../../games/bastion3d/src/data/items.ts';
import { LEGEND, LEGEND_KEYS, LEGEND_POOL, SIGNATURE, WISH_WEIGHT } from '../../../games/bastion3d/src/data/legend.ts';
import { GEAR_AUTO, LOOT, LOOT_SRC, LOOT_STREAM } from '../../../games/bastion3d/src/data/loot.ts';
import { QUALITY } from '../../../games/bastion3d/src/data/quality.ts';
import { SET_DROP, SET_KEYS, SETS } from '../../../games/bastion3d/src/data/sets.ts';
import { SKILL_AFFIX, SKILL_AFFIX_ROLL } from '../../../games/bastion3d/src/data/skill-affixes.ts';

import { LOOT_VIEW } from '../../../games/bastion3d/src/data/view.ts';

function indexes(keys) {
  return (key) => {
    const i = keys.indexOf(key);
    if (i < 0) throw Error(`Unknown equipment key ${key}`);
    return i;
  };
}
const affix = indexes(AFFIX_KEYS);
const base = indexes(GEAR_KEYS);
const legend = indexes(LEGEND_KEYS);
const cost = (c) => MAT_KEYS.map((k) => c?.[k] ?? 0);
const named = (g) => ({ ...g, base: base(g.base) });
const ranged = GEAR_KEYS.filter((k) => GEAR[k].slot !== 'weapon' || k === 'bow' || k === 'crossbow');
const order = ['walker', 'fat', 'camp', 'chief', 'elite', 'midBoss', 'king'];

export const stores = {
  items: SHOP_ORDER.map((k) => ({ ...IDEF[k], group: indexes(ITEM_CD_GROUPS)(IDEF[k].group) })),
  buff: ARMY_BUFF,
  draw: LOOT_VIEW,
  setBeam: SET_DROP.beam,
  awakening: HERO_KINDS.map((k) => AWAKENING[k]),
  wave: WAVE,
  radius: HERO.shopR,
  sell: HERO.sell,
  slots: [HERO.slots, HERO.bagSlots, HERO.potSlots],
  titles: GEAR_SLOTS.map((k) => SLOT_NAME[k]),
  mats: MAT_KEYS.map((k) => MATS[k]),
  source: order.map((k) => {
    const s = LOOT_SRC[k];
    return {
      ...s,
      key: k,
      grow: GROWTH.drop[k] ?? 0,
      set: SET_DROP.chance[k] ?? 0,
      extra: cost(s.extra),
      miss: cost(s.miss),
    };
  }),
  loot: LOOT,
  stream: LOOT_STREAM,
  auto: GEAR_AUTO,
  quality: QUALITY,
  roll: { ...AFFIX_ROLL, ...ATTR_ROLL },
  tiers: AFFIX_TIERS,
  affixes: AFFIX_KEYS.map((key) => ({ ...AFFIX[key], key })),
  kinds: HERO_KINDS.map((k) => ({
    weapon: k === 'watcher' ? null : base(MELEE_WEAPON[k]),
    bases: ranged.filter((m) => k === 'watcher' || m !== 'quiver').map(base),
    legends: LEGEND_POOL[k].map(legend),
    special: SIGNATURE[k].map(legend),
    gems: GEM_SKILLS[k],
    pools: GEAR_SLOTS.map((s) => ((k !== 'watcher' && MELEE_POOL[s]) || SLOT_POOL[s]).map(affix)),
  })),
  bases: GEAR_KEYS.map((key) => {
    const v = GEAR[key];
    return { key, name: v.name, slot: indexes(GEAR_SLOTS)(v.slot), main: v.main.map(affix) };
  }),
  skill: SKILL_AFFIX,
  skillRoll: SKILL_AFFIX_ROLL,
  growth: named(BLOODBLADE),
  wild: legend('corpse'),
  legends: LEGEND_KEYS.map((key) => {
    const d = LEGEND[key];
    const bonus = d.one
      ? [
          [affix(d.one), d.v],
          [affix(d.two), d.w],
        ]
      : [];
    return { key, ...named(d), bonus };
  }),
  wishWeight: WISH_WEIGHT,
  sets: SET_KEYS.map((key) => ({ key, ...SETS[key], pieces: SETS[key].pieces.map(named) })),
  salvage: SALVAGE.map(cost),
  bag: SALVAGE_BAG,
  bonus: QUALITY.map((_, i) => {
    const x = SALVAGE_BONUS[i];
    return x ? [indexes(MAT_KEYS)(x.mat), x.odds] : null;
  }),
  legion: LEGION,
  upgrade: { ...UPGRADE, cost: UPGRADE.cost.map(cost) },
  promote: QUALITY.map((_, i) => PROMOTE[i] ?? 0),
  reroll: cost(REROLL.cost),
  gems: GEM_VALUES,
  combine: COMBINE,
};
