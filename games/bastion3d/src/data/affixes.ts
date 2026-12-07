// Gear affixes and gear bases: what a dropped item can roll and how strong it is. Balance changes go here.

/** An affix's value at item level 10, quality ×1 (rate: fraction off the seconds per shot), and its rounding step. */
export interface AffixDef {
  name: string;
  base: number;
  step: number;
}
const AFFIX_TABLE = {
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

/** Random affixes each gear kind may roll beside its main one (never the same affix twice on one item). */
export const KIND_POOL = {
  weapon: ['dmg', 'rate', 'crit', 'critMul', 'range'],
  armor: ['hp', 'armor', 'evade', 'spd'],
  trinket: ['dmg', 'hp', 'armor', 'rate', 'crit', 'evade', 'spd'],
} as const satisfies Record<string, readonly AffixKey[]>;
export type GearKind = keyof typeof KIND_POOL;

/** A gear base: its kind and the affixes its main one is picked from. The hero carries one weapon at most. */
export interface GearBase {
  name: string;
  kind: GearKind;
  main: readonly AffixKey[];
}
const GEAR_TABLE = {
  bow: { name: '长弓', kind: 'weapon', main: ['dmg'] },
  crossbow: { name: '劲弩', kind: 'weapon', main: ['dmg'] },
  mail: { name: '战甲', kind: 'armor', main: ['hp'] },
  shield: { name: '圆盾', kind: 'armor', main: ['armor'] },
  helm: { name: '头盔', kind: 'armor', main: ['hp', 'armor'] },
  amulet: { name: '护符', kind: 'trinket', main: ['dmg', 'hp', 'crit', 'evade'] },
  ring: { name: '戒指', kind: 'trinket', main: ['dmg', 'armor', 'rate', 'crit'] },
  boots: { name: '靴子', kind: 'trinket', main: ['spd'] },
} as const satisfies Record<string, GearBase>;
export type GearKey = keyof typeof GEAR_TABLE;
export const GEAR: Readonly<Record<GearKey, GearBase>> = GEAR_TABLE;
export const GEAR_KEYS = Object.keys(GEAR_TABLE) as GearKey[];
