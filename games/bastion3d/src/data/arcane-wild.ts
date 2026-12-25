// The arcane court on a map: what its fighters weigh in the horde's table and in the army, the ranks its wild guards
// carry, and who keeps which landmark. Their numbers: arcane.ts. As low in the import graph as court-wild.ts.
import { t } from '../i18n/t.ts';
import { isLord, KIN, MAGE_IDS, MAGE_MOVES, type MageId, mageClip } from './arcane.ts';
import type { CourtStats, HallPost } from './court-wild.ts';
import type { ArmorType } from './damage.ts';

/** The forge's machines have the same short names, so the court's guards carry a mark. */
export type ArcaneGuard = `arc-${MageId}`;
export const guardOfMage = (id: MageId): ArcaneGuard => `arc-${id}`;
export const isArcaneGuard = (id: string): id is ArcaneGuard => id.startsWith('arc-');
export const mageOfGuard = (id: ArcaneGuard): MageId => id.slice(4) as MageId;
const each = <T>(of: (id: MageId) => T): Readonly<Record<ArcaneGuard, T>> =>
  Object.fromEntries(MAGE_IDS.map((id) => [guardOfMage(id), of(id)])) as Record<ArcaneGuard, T>;

const HIDE: Partial<Record<MageId, readonly [number, ArmorType]>> = { U05: [7, 'heavy'], E03R: [8, 'heavy'] };
function hideOf(id: MageId): readonly [number, ArmorType] {
  if (isLord(id)) return [6, 'hero'];
  return HIDE[id] ?? (id.startsWith('E') ? [3, 'medium'] : [1, 'light']);
}
const FORM: Partial<Record<MageId, string>> = {
  F1: t`万法之主`,
  S03A: t`万法之主·奥术星神`,
  S07: t`万法之主·蚀日女皇`,
};
const round = (v: number): number => Math.round(v * 100) / 100;
/** Its row as panels, the crowd and the army read it; `range` from middle to hide, `rate` one blow and the rest. */
export const ARCANE_STATS = each((id): CourtStats => {
  const { name, hp, dmg, atk, speed, tall, body, rest } = KIN[id];
  const [armor, armorType] = hideOf(id);
  return {
    name: FORM[id] ?? name,
    hp,
    dmg,
    atkType: atk,
    range: round(MAGE_MOVES[id][0].cast + body),
    rate: round(mageClip(id, 'Attack').seconds + rest),
    spd: speed,
    sc: tall,
    body,
    armor,
    armorType,
  };
});
export const ARCANE_RANK = {
  'arc-U01': 47,
  'arc-U02': 48,
  'arc-U03': 49,
  'arc-U04': 50,
  'arc-U05': 51,
  'arc-U06': 52,
  'arc-E01S': 53,
  'arc-E02R': 54,
  'arc-E03R': 55,
  'arc-E04R': 56,
  'arc-E05R': 57,
  'arc-F1': 58,
  'arc-S03A': 59,
  'arc-S07': 60,
} as const satisfies Record<ArcaneGuard, number>;
/** The same ranks by the names zombies.ts gives them. */
export const ARCANE_ZRANK = {
  flameAdept: ARCANE_RANK['arc-U01'],
  stormAdept: ARCANE_RANK['arc-U02'],
  frostAdept: ARCANE_RANK['arc-U03'],
  starArcher: ARCANE_RANK['arc-U04'],
  runeGuard: ARCANE_RANK['arc-U05'],
  dawnSister: ARCANE_RANK['arc-U06'],
  pyreMagister: ARCANE_RANK['arc-E01S'],
  frostSaint: ARCANE_RANK['arc-E02R'],
  starArchon: ARCANE_RANK['arc-E03R'],
  thunderArbiter: ARCANE_RANK['arc-E04R'],
  timeWeaver: ARCANE_RANK['arc-E05R'],
  arcaneLord: ARCANE_RANK['arc-F1'],
  arcaneGoddess: ARCANE_RANK['arc-S03A'],
  arcaneEmpress: ARCANE_RANK['arc-S07'],
} as const;
/** The army's name for each of them. */
export const ARCANE_KEY = {
  'arc-U01': 'flame-adept',
  'arc-U02': 'storm-adept',
  'arc-U03': 'frost-adept',
  'arc-U04': 'star-archer',
  'arc-U05': 'rune-guard',
  'arc-U06': 'dawn-sister',
  'arc-E01S': 'pyre-magister',
  'arc-E02R': 'frost-saint',
  'arc-E03R': 'star-archon',
  'arc-E04R': 'thunder-arbiter',
  'arc-E05R': 'time-weaver',
  'arc-F1': 'arcane-lord',
  'arc-S03A': 'arcane-goddess',
  'arc-S07': 'arcane-empress',
} as const satisfies Record<ArcaneGuard, string>;
export type ArcaneKey = (typeof ARCANE_KEY)[ArcaneGuard];
/** Camp id, portrait and icon of the master. */
export const ARCANE_LORD = ARCANE_KEY['arc-F1'];
/** Clear ground she needs round her, m. */
export const ARCANE_ARENA = 12;

export type ArcaneSite =
  'arcane-palace' | 'arcane-college' | 'arcane-altar' | 'arcane-mine' | 'arcane-library' | 'arcane-portal';
export const isArcaneSite = (key: string | undefined): key is ArcaneSite => !!key && Object.hasOwn(ARCANE_POSTS, key);
export const ARCANE_POSTS = {
  'arcane-palace': {
    name: t`万象奥庭`,
    model: 'B01',
    s: 0.6,
    top: 16.1,
    crew: ['arc-F1'],
    out: 16,
    tier: 2,
  },
  'arcane-college': {
    name: t`星律学院`,
    model: 'B02',
    s: 0.52,
    top: 9,
    crew: ['arc-E02R', 'arc-U03', 'arc-U02'],
    out: 9,
    tier: 1,
  },
  'arcane-altar': {
    name: t`元素祭坛`,
    model: 'B03',
    s: 0.6,
    top: 8.5,
    crew: ['arc-E01S', 'arc-U01', 'arc-U01'],
    out: 9,
    tier: 1,
  },
  'arcane-mine': {
    name: t`魔晶矿场`,
    model: 'B04',
    s: 0.54,
    top: 9,
    crew: ['arc-E03R', 'arc-U05', 'arc-U05'],
    out: 9,
    tier: 1,
  },
  'arcane-library': {
    name: t`禁典书库`,
    model: 'B05',
    s: 0.58,
    top: 9,
    crew: ['arc-E05R', 'arc-E04R'],
    out: 9,
    tier: 2,
    hoard: { gold: 500, loot: 'chief' },
  },
  'arcane-portal': {
    name: t`跃迁门庭`,
    model: 'B06',
    s: 0.65,
    top: 8.9,
    crew: ['arc-U04', 'arc-U04', 'arc-U06'],
    out: 7.5,
    tier: 1,
  },
} as const satisfies Record<ArcaneSite, HallPost>;
/** What the court's houses give whoever holds them. */
export const ARCANE_BOON = {
  /** Every magic wound of the player's side, times this. */
  altar: 1.1,
  /** Seconds from one jewel's shard out of the mine to the next. */
  mine: { shard: 50 },
} as const;
