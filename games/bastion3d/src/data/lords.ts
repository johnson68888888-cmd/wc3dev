// The field bosses: one per kind per map, each with its own stat row, camp id and rank. Combat, panels and picking
// read the row through `lordOf`, so a new boss needs no check of its own in them.

import { t } from '../i18n/t.ts';
import { ARCANE_PACT, ARCANE_UNITS } from './arcane-hires.ts';
import { ARCANE_ARENA, ARCANE_LORD, ARCANE_RANK, isArcaneGuard } from './arcane-wild.ts';
import type { CalamityId } from './calamity.ts';
import { FIEND_KEY, isCalamity } from './calamity-wild.ts';
import { CALDERA, FURNACE, MOUNTAIN_LORD } from './caldera.ts';
import { COURT_PACT } from './court-hires.ts';
import { COURT_RANK, COURT_STATS, EMPRESS, EMPRESS_ARENA } from './court-wild.ts';
import type { ArmorType, AtkType } from './damage.ts';
import { GUARD_ZRANK, guardOf, guardRow } from './hall-posts.ts';
import { hiredAs, SKY_PACT, SKY_UNITS } from './sky-hires.ts';
import { EMPEROR_ARENA, SKY_EMPEROR, SKY_RANK, SKY_STATS } from './sky-wild.ts';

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

export const LORD_RANK = {
  caldera: 10,
  stag: 15,
  empress: COURT_RANK.QE,
  emperor: SKY_RANK.J2,
  arcane: ARCANE_RANK['arc-F1'],
} as const;
const isMaster = (rank: number): boolean => rank >= LORD_RANK.arcane && isArcaneGuard(guardOf(rank) ?? '');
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
function lordRow(rank: number): Lord | undefined {
  if (rank === LORD_RANK.caldera) return MOUNTAIN_LORD;
  if (rank === LORD_RANK.empress) return COURT_STATS.QE;
  if (rank === SKY_RANK.J2 || rank === SKY_RANK.J3) return SKY_STATS[rank === SKY_RANK.J2 ? 'J2' : 'J3'];
  if (isMaster(rank)) return guardRow(rank);
  return rank === LORD_RANK.stag ? CROWN_STAG : isCalamity(guardOf(rank)) ? guardRow(rank) : undefined;
}
// answered from tables: the crowd's loops ask for every zombie
const RANKS = 1 + Math.max(...Object.values(LORD_RANK), ...Object.values(GUARD_ZRANK));
const LORDS = Array.from({ length: RANKS }, (_, rank) => lordRow(rank));
const ROWS = LORDS.map((lord, rank) => guardRow(rank) ?? lord);
/** The stat row of a field boss's rank; undefined for everyone else. */
export const lordOf = (rank: number): Lord | undefined => LORDS[rank];
/** The stat row of a field boss or of a lesser guard of a great hall. */
export const statsOf = (rank: number): Lord | undefined => ROWS[rank];

/** Radius of the ring under a selected boss or guard of a hall, m. */
export function giantRing(rank: number): number | undefined {
  const guard = guardRow(rank);
  if (guard) return guard.body * 1.6;
  return lordOf(rank) ? 3.1 : undefined;
}
/** A field boss's id by rank: its camp, portrait and icon share it. */
type LordId =
  | typeof CALDERA
  | typeof STAG
  | typeof EMPRESS
  | typeof SKY_EMPEROR
  | typeof ARCANE_LORD
  | (typeof FIEND_KEY)[CalamityId];
export function lordId(rank: number): LordId | undefined {
  if (rank === LORD_RANK.caldera) return CALDERA;
  if (rank === LORD_RANK.empress) return EMPRESS;
  if (rank === SKY_RANK.J2 || rank === SKY_RANK.J3) return SKY_EMPEROR;
  if (isMaster(rank)) return ARCANE_LORD;
  const guard = guardOf(rank);
  if (isCalamity(guard)) return FIEND_KEY[guard];
  return rank === LORD_RANK.stag ? STAG : undefined;
}

/** Camp ids of the field bosses, their rank and the clear ground each needs round him. */
const LORD_CAMPS: Partial<Record<string, { rank: number; arena: number }>> = {
  [CALDERA]: { rank: LORD_RANK.caldera, arena: FURNACE.arena },
  [STAG]: { rank: LORD_RANK.stag, arena: 13 },
  [EMPRESS]: { rank: LORD_RANK.empress, arena: EMPRESS_ARENA },
  [SKY_EMPEROR]: { rank: LORD_RANK.emperor, arena: EMPEROR_ARENA },
  [ARCANE_LORD]: { rank: LORD_RANK.arcane, arena: ARCANE_ARENA },
};
export const lordCamp = (id?: string): { rank: number; arena: number } | undefined => LORD_CAMPS[id ?? ''];

/** The order here fixes the training keys even when the other lord is still alive. */
export const PACT = ['colossus', CALDERA] as const;
export const GROVE_PACT = ['tomb-oak', STAG] as const;
export const LORD_UNITS = [...PACT, ...GROVE_PACT, ...COURT_PACT, ...SKY_PACT, ...ARCANE_PACT] as const;
export type LordUnit = (typeof LORD_UNITS)[number];
/** By every name they serve under, an ascended emperor's included. */
const GIANTS: ReadonlySet<string> = new Set(
  Object.keys({ ...SKY_UNITS, ...ARCANE_UNITS })
    .concat(LORD_UNITS)
    .filter((k) => LORD_UNITS.includes(hiredAs(k) as LordUnit)),
);
export const isGiant = (key: string): key is LordUnit => GIANTS.has(key);

export const FOREST_GIANTS = {
  [STAG]: { ...CROWN_STAG, melee: true, tint: [1, 1, 1], gold: 800, wood: 0, sight: 18, pop: 8, bt: 24 },
  'tomb-oak': {
    name: t`古树卫士`,
    melee: true,
    tint: [1, 1, 1],
    gold: 320,
    wood: 0,
    sight: 15,
    pop: 4,
    bt: 14,
    hp: 2400,
    armor: 5,
    dmg: 52,
    range: 2.55,
    rate: 2.1,
    spd: 2.1,
    sc: 4.65,
    atkType: 'normal',
    armorType: 'heavy',
  },
} as const;
