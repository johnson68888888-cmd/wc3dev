// Gear sets: three pieces each, bonuses at two and three distinct pieces worn (each piece in its own gear slot).
// Balance changes go here.

import { t } from '../i18n/t.ts';
import type { GearKey } from './affixes.ts';

/** A set piece: its item name and gear base. */
interface SetPiece {
  name: string;
  base: GearKey;
}
/** A set: its name and three pieces; the rest are its bonuses' numbers (hud/gear-text.ts words them). */
export interface SetDef {
  name: string;
  pieces: readonly [SetPiece, SetPiece, SetPiece];
}
const SET_TABLE = {
  /** 2: hero crit odds + crit; 3: a hero crit also fires a homing arrow (homing × the shot) at the nearest other
   *  zombie within homingR m of its target */
  hunter: {
    name: t`猎魔者`,
    pieces: [
      { name: t`猎魔弓`, base: 'bow' },
      { name: t`猎魔护目镜`, base: 'helm' },
      { name: t`猎魔皮靴`, base: 'boots' },
    ],
    crit: 0.1,
    homing: 0.5,
    homingR: 10,
  },
  /** 2: buildings take bldTake × damage; 3: while the hero stands within wallR m of a wall, soldiers within armorR m
   *  of it have + armor */
  wall: {
    name: t`城墙守卫`,
    pieces: [
      { name: t`守卫重盔`, base: 'helm' },
      { name: t`守卫塔盾`, base: 'shield' },
      { name: t`守卫胸甲`, base: 'mail' },
    ],
    bldTake: 0.85,
    wallR: 10,
    armorR: 12,
    armor: 3,
  },
  wind: {
    name: t`踏风者`,
    pieces: [
      { name: t`踏风面甲`, base: 'helm' },
      { name: t`踏风战衣`, base: 'mail' },
      { name: t`踏风护腿`, base: 'greaves' },
    ],
    haste: 0.1,
    r: 4,
    hit: 0.5,
  },
  winter: {
    name: t`永冬军势`,
    pieces: [
      { name: t`永冬胸铠`, base: 'mail' },
      { name: t`永冬胫甲`, base: 'greaves' },
      { name: t`永冬骨盾`, base: 'shield' },
    ],
    take: 0.85,
    mul: 1.1,
    dur: 2,
  },
} as const satisfies Record<string, SetDef & Record<string, unknown>>;
export type SetKey = keyof typeof SET_TABLE;
export const SETS: typeof SET_TABLE = SET_TABLE;
export const SET_KEYS = Object.keys(SET_TABLE) as SetKey[];

/** Set pieces drop as purple items (QUALITY numbers) with a green-gold light; `chance`: odds that a non-orange drop of
 *  the source is a set piece instead (one loot draw per item of these sources). */
export const SET_DROP = {
  beam: [0.66, 1, 0.035],
  chance: { chief: 0.25, midBoss: 0.4, king: 0.4 },
} as const;
