// Gear affixes and gear bases: what a dropped item can roll and how strong it is. Balance changes go here.

/** An affix's value at item level 10, quality ×1 (rate: fraction off the seconds per shot), and its rounding step. */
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
} as const satisfies Record<string, AffixDef>;
export type AffixKey = keyof typeof AFFIX_TABLE;
export const AFFIX: Readonly<Record<AffixKey, AffixDef>> = AFFIX_TABLE;
export const AFFIX_KEYS = Object.keys(AFFIX_TABLE) as AffixKey[];

/** value = base × (lvBase + lvStep × item level) × quality mult × (1 ± spread) */
export const AFFIX_ROLL = { lvBase: 0.6, lvStep: 0.1, spread: 0.15 } as const;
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
  weapon: ['dmg', 'rate', 'crit', 'critMul', 'range'],
  offhand: ['dmg', 'hp', 'armor', 'rate', 'crit', 'evade'],
  helm: ['hp', 'armor', 'crit', 'critMul', 'range'],
  armor: ['hp', 'armor', 'evade', 'dmg'],
  legs: ['hp', 'armor', 'evade', 'spd'],
  trinket: ['dmg', 'hp', 'armor', 'rate', 'crit', 'critMul', 'evade', 'spd'],
} as const satisfies Record<GearSlot, readonly AffixKey[]>;

export const MELEE_POOL = {
  weapon: ['dmg', 'rate', 'crit', 'critMul', 'splash', 'recovery'],
  helm: ['hp', 'armor', 'crit', 'critMul', 'recovery'],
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
