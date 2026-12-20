// Gear affixes and gear bases: what a dropped item can roll and how strong it is. Balance changes go here.

/** An affix's value at item level 10, tier ×1 (rate: fraction off the seconds per shot), and its rounding step.
 *  str / agi / int: hero attribute points; main: points of the wearer's primary attribute (data/vitals.ts). */
export interface AffixDef {
  name: string;
  base: number;
  step: number;
}
const AFFIX_TABLE = {
  splash: { name: '近战溅射', base: 5, step: 1 },
  recovery: { name: '命中回血', base: 6, step: 1 },
  dmg: { name: '攻击', base: 10, step: 1 },
  hp: { name: '生命', base: 200, step: 5 },
  armor: { name: '护甲', base: 4, step: 0.5 },
  rate: { name: '攻速', base: 0.1, step: 0.01 },
  crit: { name: '暴击率', base: 0.06, step: 0.005 },
  critMul: { name: '暴击伤害', base: 0.4, step: 0.05 },
  evade: { name: '闪避', base: 0.05, step: 0.005 },
  range: { name: '射程', base: 2, step: 0.5 },
  spd: { name: '移速', base: 0.6, step: 0.05 },
  main: { name: '主属性', base: 5, step: 1 },
  str: { name: '力量', base: 5, step: 1 },
  agi: { name: '敏捷', base: 5, step: 1 },
  int: { name: '智力', base: 5, step: 1 },
} as const satisfies Record<string, AffixDef>;
export type AffixKey = keyof typeof AFFIX_TABLE;
export const AFFIX: Readonly<Record<AffixKey, AffixDef>> = AFFIX_TABLE;
export const AFFIX_KEYS = Object.keys(AFFIX_TABLE) as AffixKey[];

/** value = base × (lvBase + lvStep × item level) × a multiplier rolled within the affix's tier (AFFIX_TIERS) */
export const AFFIX_ROLL = { lvBase: 0.6, lvStep: 0.07 } as const;
/** Affix tiers T1 (best) to T5, by index tier - 1: the multiplier range and the item level a tier needs. An item
 *  rolls each affix uniformly between its quality's worst tier (QUALITY tier) and the best its level allows; the
 *  main affix one tier better (within the level's best). */
export const AFFIX_TIERS = [
  { lo: 1.15, hi: 1.3, lv: 8 },
  { lo: 1, hi: 1.15, lv: 5 },
  { lo: 0.85, hi: 1, lv: 3 },
  { lo: 0.7, hi: 0.85, lv: 1 },
  { lo: 0.55, hi: 0.7, lv: 1 },
] as const satisfies readonly { lo: number; hi: number; lv: number }[];
/** Attribute affixes (str, agi, int) as one pool entry: the share each takes, the wearer's primary one `primary`. */
export const ATTR_ROLL = { primary: 0.6, other: 0.2 } as const;
/** The hero's totals of these never pass the cap, whatever it carries. */
export const STAT_CAP = { crit: 0.6, evade: 0.4 } as const;

/** The hero's six equipment slots, in panel order (G.hero.items 0..5): each holds only gear of its own slot. */
export const GEAR_SLOTS = ['weapon', 'offhand', 'helm', 'armor', 'legs', 'trinket'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
export const SLOT_NAME: Readonly<Record<GearSlot, string>> = {
  weapon: '武器',
  offhand: '副手',
  helm: '头盔',
  armor: '护甲',
  legs: '护腿',
  trinket: '饰品',
};

/** Random affixes each slot's gear may roll beside its main one (never the same affix twice on one item). */
export const SLOT_POOL = {
  weapon: ['dmg', 'rate', 'crit', 'critMul', 'range', 'main', 'str', 'agi', 'int'],
  offhand: ['dmg', 'hp', 'armor', 'rate', 'crit', 'evade', 'str', 'agi', 'int'],
  helm: ['hp', 'armor', 'crit', 'critMul', 'range', 'str', 'agi', 'int'],
  armor: ['hp', 'armor', 'evade', 'dmg', 'main', 'str', 'agi', 'int'],
  legs: ['hp', 'armor', 'evade', 'spd', 'str', 'agi', 'int'],
  trinket: ['dmg', 'hp', 'armor', 'rate', 'crit', 'critMul', 'evade', 'spd', 'main', 'str', 'agi', 'int'],
} as const satisfies Record<GearSlot, readonly AffixKey[]>;

export const MELEE_POOL = {
  weapon: ['dmg', 'rate', 'crit', 'critMul', 'splash', 'recovery', 'main', 'str', 'agi', 'int'],
  helm: ['hp', 'armor', 'crit', 'critMul', 'recovery', 'str', 'agi', 'int'],
} as const satisfies Partial<Record<GearSlot, readonly AffixKey[]>>;

/** A gear base: the slot it is worn in and the affixes its main one is picked from. */
export interface GearBase {
  name: string;
  slot: GearSlot;
  main: readonly AffixKey[];
}
const GEAR_TABLE = {
  hammer: { name: '战锤', slot: 'weapon', main: ['dmg'] },
  longsword: { name: '长剑', slot: 'weapon', main: ['dmg'] },
  greatsword: { name: '巨剑', slot: 'weapon', main: ['dmg'] },
  bow: { name: '长弓', slot: 'weapon', main: ['dmg'] },
  crossbow: { name: '劲弩', slot: 'weapon', main: ['dmg'] },
  shield: { name: '圆盾', slot: 'offhand', main: ['armor'] },
  quiver: { name: '箭袋', slot: 'offhand', main: ['dmg', 'rate'] },
  helm: { name: '头盔', slot: 'helm', main: ['hp', 'armor'] },
  mail: { name: '战甲', slot: 'armor', main: ['hp'] },
  greaves: { name: '护腿', slot: 'legs', main: ['hp', 'armor'] },
  boots: { name: '靴子', slot: 'legs', main: ['spd'] },
  amulet: { name: '护符', slot: 'trinket', main: ['dmg', 'hp', 'crit', 'evade'] },
  ring: { name: '戒指', slot: 'trinket', main: ['dmg', 'armor', 'rate', 'crit'] },
} as const satisfies Record<string, GearBase>;
export type GearKey = keyof typeof GEAR_TABLE;
export const GEAR: Readonly<Record<GearKey, GearBase>> = GEAR_TABLE;
export const GEAR_KEYS = Object.keys(GEAR_TABLE) as GearKey[];
/** The equipment slot index (0..5) gear on base k is worn in. */
export const slotOf = (k: GearKey): number => GEAR_SLOTS.indexOf(GEAR[k].slot);
