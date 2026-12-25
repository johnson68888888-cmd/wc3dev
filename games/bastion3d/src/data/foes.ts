// The row of any zombie by its type, rank and actor: the crowd, its specials, the legion, the wild and the halls alike.
// The simulation and the panels read a fighter's numbers here and nowhere else.
import {
  BROOD_STATS,
  CROWD_STATS,
  type FoeStats,
  HEFT,
  LEGION_STATS,
  type LegionId,
  SPECIAL_STATS,
  WILD_STATS,
} from './foe-stats.ts';
import { wildKind } from './frontier.ts';
import { GUARD_HEFT } from './guard-heft.ts';
import { guardOf, guardRow } from './hall-posts.ts';
import { HOST } from './legion.ts';
import { lordOf, statsOf } from './lords.ts';
import { type ZombieType, ZRANK, ZT, ZTYPE } from './zombies.ts';

const TYPES = ZT.length;
const RANKS = Math.max(...Object.values(ZRANK)) + 1;
const ACTORS = RANKS * TYPES;
const SPECIAL = new Map<number, FoeStats>(
  Object.entries(SPECIAL_STATS).map(([k, r]) => [ZRANK[k as keyof typeof SPECIAL_STATS], r]),
);

/** A guard or a lord of the halls, or a lord of the field, in the fields of the table. */
function neutral(rank: number): FoeStats | undefined {
  const r = statsOf(rank);
  if (!r) return undefined;
  const { name, hp, dmg, range, rate, spd, armor, armorType, atkType } = r;
  const id = guardOf(rank);
  const heft = id ? GUARD_HEFT[id] : HEFT.giant;
  const body = guardRow(rank)?.body ?? CROWD_STATS.fat.body;
  const tier = lordOf(rank) ? 'boss' : 'wild';
  return { name, tier, hp, dmg, bdmg: dmg, range, rate, spd, armor, armorType, atkType, body, heft };
}
function ranked(rank: number): FoeStats | undefined {
  const wild = wildKind(rank);
  return wild ? WILD_STATS[wild] : (SPECIAL.get(rank) ?? neutral(rank));
}
/** Every row is built by the same literal, so that the hot loops see one shape. */
function full(type: number, r: FoeStats = ZT[type]): ZombieType {
  const { rad, stride, hitY, sc, tint, tintVary, evade }: ZombieType = ZT[type];
  const { name, tier, hp, dmg, bdmg, range, rate, spd, armor, armorType, atkType, body, heft } = r;
  return {
    ...{ name, tier, hp, dmg, bdmg, range, rate, spd, armor, armorType, atkType, body, heft },
    ...{ rad, stride, hitY, sc, tint, tintVary, evade },
  };
}
const FOES: readonly ZombieType[] = [
  ...Array.from({ length: ACTORS }, (_, k) => full(k % TYPES, ranked(Math.floor(k / TYPES)))),
  ...HOST.flatMap((h) => ZT.map((_, type) => full(type, LEGION_STATS[h.id as LegionId]))),
];
const BROOD: readonly ZombieType[] = BROOD_STATS.map((r) => full(ZTYPE.fat, r));
/** The row of the brood mother who leads a camp of this tier. */
export const broodRow = (tier: number): ZombieType => BROOD[tier];
/** The row of a zombie of this type, rank (ZRANK) and actor (index in HOST + 1, 0: none). */
export const foeRow = (type: number, rank: number, host: number): ZombieType =>
  FOES[host ? ACTORS + (host - 1) * TYPES + type : rank * TYPES + type];
