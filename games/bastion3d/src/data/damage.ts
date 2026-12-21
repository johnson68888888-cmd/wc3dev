// WC3 attack types vs armor types: the damage multiplier table and its single lookup. Balance changes go here.

/** Attack types; the index is the code projectiles store. */
import { t } from '../i18n/t.ts';

export const ATTACK_TYPES = ['normal', 'pierce', 'siege', 'magic', 'chaos'] as const;
export const ARMOR_TYPES = ['light', 'medium', 'heavy', 'fort', 'hero'] as const;
export type AtkType = (typeof ATTACK_TYPES)[number];
export type ArmorType = (typeof ARMOR_TYPES)[number];

export const ATK_NAME = {
  normal: t`普通`,
  pierce: t`穿刺`,
  siege: t`攻城`,
  magic: t`魔法`,
  chaos: t`混乱`,
} as const satisfies Record<AtkType, string>;
export const ARMOR_NAME = {
  light: t`轻甲`,
  medium: t`中甲`,
  heavy: t`重甲`,
  fort: t`城甲`,
  hero: t`英雄甲`,
} as const satisfies Record<ArmorType, string>;

/** Damage multiplier of each attack type vs each armor type (WC3); a pair left out is 1. */
export const MATRIX = {
  normal: { medium: 1.5, fort: 0.7 },
  pierce: { light: 2, medium: 0.75, fort: 0.35, hero: 0.5 },
  siege: { medium: 0.5, fort: 1.5, hero: 0.5 },
  magic: { light: 1.25, medium: 0.75, heavy: 2, fort: 0.35, hero: 0.5 },
  chaos: {},
} as const satisfies Record<AtkType, Partial<Record<ArmorType, number>>>;

/** Every building's armor type. */
export const BUILDING_ARMOR: ArmorType = 'fort';
/** Legend and artifact effects (lightning, corpse bursts): WC3 spell damage, like chaos vs all but heroes. */
export const SPELL_ATK: AtkType = 'chaos';

const TABLE: Partial<Record<string, Partial<Record<string, number>>>> = MATRIX;
/** Multiplier of an atk hit on armorType (unknown pairs: 1). The one place type multipliers are read. */
export const dmgMul = (atk: AtkType, armorType: ArmorType): number => TABLE[atk]?.[armorType] ?? 1;

/**
 * WC3 high ground: a shot from `diff` m or more above its target deals ×(1 + bonus); from that far below, ×(1 −
 * penalty).
 */
export const HIGH_GROUND = { diff: 2, bonus: 0.25, penalty: 0.25 } as const;

/** Damage multiplier of a shot fired from `dy` m above the target's ground (negative: below it). */
export const highGroundMul = (dy: number): number =>
  dy >= HIGH_GROUND.diff ? 1 + HIGH_GROUND.bonus : dy <= -HIGH_GROUND.diff ? 1 - HIGH_GROUND.penalty : 1;
