// The field bosses: one per map at most, each with its own stat row, camp id and rank. Combat, panels and picking
// read the row through `lordOf`, so a new boss needs no check of its own in them.

import { t } from '../i18n/t.ts';
import { CALDERA, FURNACE, MOUNTAIN_LORD } from './caldera.ts';
import type { ArmorType, AtkType } from './damage.ts';

/** Camp id of the crowned stag. */
export const STAG = 'crown-stag';
/** The crowned stag's body: quicker and lighter than the lord of the burning mountain. */
export const CROWN_STAG = {
  name: t`荆冠鹿王`,
  hp: 5600,
  armor: 5,
  dmg: 74,
  range: 5.8,
  rate: 2.06,
  spd: 2.6,
  sc: 7.6,
  atkType: 'siege',
  armorType: 'heavy',
} as const;

export const LORD_RANK = { caldera: 10, stag: 15 } as const;
interface Lord {
  name: string;
  hp: number;
  armor: number;
  dmg: number;
  range: number;
  rate: number;
  spd: number;
  sc: number;
  atkType: AtkType;
  armorType: ArmorType;
}
/** The stat row of a field boss's rank; undefined for everyone else. */
export function lordOf(rank: number): Lord | undefined {
  if (rank === LORD_RANK.caldera) return MOUNTAIN_LORD;
  return rank === LORD_RANK.stag ? CROWN_STAG : undefined;
}

/** A field boss's id by rank: its camp, portrait and icon share it. */
export function lordId(rank: number): typeof CALDERA | typeof STAG | undefined {
  if (rank === LORD_RANK.caldera) return CALDERA;
  return rank === LORD_RANK.stag ? STAG : undefined;
}

/** Camp ids of the field bosses, their rank and the clear ground each needs round him. */
const LORD_CAMPS: Partial<Record<string, { rank: number; arena: number }>> = {
  [CALDERA]: { rank: LORD_RANK.caldera, arena: FURNACE.arena },
  [STAG]: { rank: LORD_RANK.stag, arena: 13 },
};
export const lordCamp = (id?: string): { rank: number; arena: number } | undefined => LORD_CAMPS[id ?? ''];
