// Cursed gear: stronger numbers with a price, stuck to the hero until purified at a shop. Balance changes go here.

/** A curse: its name and what it costs the hero while the item is carried. */
export interface CurseDef {
  name: string;
  /** the hero can't be healed (potions, dawn, level-ups, the cloak) */
  noHeal?: boolean;
  /** the hero loses this fraction of its maximum health per second, never below `floor` of it */
  drain?: number;
  floor?: number;
}
const CURSE_TABLE = {
  thirst: { name: '饥渴', noHeal: true },
  bleed: { name: '失血', drain: 0.01, floor: 0.1 },
} as const satisfies Record<string, CurseDef>;
export type CurseKey = keyof typeof CURSE_TABLE;
export const CURSE: Readonly<Record<CurseKey, CurseDef>> = CURSE_TABLE;
export const CURSE_KEYS = Object.keys(CURSE_TABLE) as CurseKey[];

export const CURSED = {
  /** odds that a purple or orange drop (not a set piece) is cursed; its affixes are × mult */
  odds: 0.08,
  mult: 1.6,
  /** purifying at a shop: gold = base + perLv × item level; the affixes keep `keep` of their cursed values */
  gold: 150,
  perLv: 25,
  keep: 0.8,
} as const;
