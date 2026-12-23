// The sunken court on a map: the numbers of its six fighters, the ranks its wild guards carry in the horde's table, and
// who keeps which landmark. Bottom of the import graph: hall-posts.ts, lords.ts and tide.ts read it.
import { t } from '../i18n/t.ts';
import type { ArmorType, AtkType } from './damage.ts';
import type { LootSourceKey } from './loot.ts';
import type { UnitId } from './sky-units.ts';

export type CourtId = 'QE' | 'T1' | 'PB' | 'HB' | 'C2' | 'JA';
/** `sc`: height, m; `body`: radius of the body, m; `rate`: seconds between two blows. */
export interface CourtStats {
  name: string;
  hp: number;
  dmg: number;
  range: number;
  rate: number;
  spd: number;
  armor: number;
  armorType: ArmorType;
  atkType: AtkType;
  sc: number;
  body: number;
}
const row = (
  name: string,
  [hp, dmg, range, rate, spd, armor, sc, body]: readonly number[],
  armorType: ArmorType,
  atkType: AtkType,
): CourtStats => ({ name, hp, dmg, range, rate, spd, armor, sc, body, armorType, atkType });
/** The same for a wild guard and a hired one. */
export const COURT_STATS: Readonly<Record<CourtId, CourtStats>> = {
  QE: row(t`深渊女帝`, [9000, 95, 15, 2.5, 3.4, 6, 6.4, 1.3], 'hero', 'magic'),
  T1: row(t`沉舰铁卫`, [1500, 78, 2.8, 2.3, 2.1, 9, 3.9, 1.05], 'heavy', 'normal'),
  PB: row(t`缄潮祭司`, [420, 20, 12, 1.9, 3.3, 1, 2.15, 0.36], 'light', 'magic'),
  HB: row(t`鳐翼伏猎者`, [460, 48, 14, 2, 3.9, 2, 2.2, 0.38], 'light', 'pierce'),
  C2: row(t`黑礁王钳`, [1100, 52, 2.1, 1.75, 3.1, 8, 1.25, 0.8], 'heavy', 'normal'),
  JA: row(t`绯幕幽母`, [700, 34, 10, 2.1, 2.7, 2, 3.3, 0.7], 'light', 'magic'),
};
export const COURT_RANK = { QE: 20, T1: 21, PB: 22, HB: 23, C2: 24, JA: 25 } as const satisfies Record<CourtId, number>;
/** The army's name for each of them. */
export const COURT_KEY = {
  QE: 'abyss-empress',
  T1: 'drowned-guard',
  PB: 'tide-priest',
  HB: 'ray-hunter',
  C2: 'reef-pincer',
  JA: 'scarlet-veil',
} as const satisfies Record<CourtId, string>;
export type CourtKey = (typeof COURT_KEY)[CourtId];
/** The same ranks by the names zombies.ts gives them. */
export const COURT_ZRANK = {
  empress: COURT_RANK.QE,
  drownedGuard: COURT_RANK.T1,
  tidePriest: COURT_RANK.PB,
  rayHunter: COURT_RANK.HB,
  reefPincer: COURT_RANK.C2,
  scarletVeil: COURT_RANK.JA,
} as const;
const byRank: (CourtId | undefined)[] = [];
for (const id of Object.keys(COURT_RANK) as CourtId[]) byRank[COURT_RANK[id]] = id;
export const isCourt = (id: string): id is CourtId => Object.hasOwn(COURT_STATS, id);
/** Which of the court a zombie row of this rank is. */
export const courtOf = (rank: number): CourtId | undefined => byRank[rank];

/** Camp id of the empress. */
export const EMPRESS = COURT_KEY.QE;
/** Clear ground she needs round her, m. */
export const EMPRESS_ARENA = 9;
/** Below this share of her life the wild empress calls the leviathan. */
export const EMPRESS_RAGE = 0.6;

export type CourtSite = 'court-palace' | 'court-temple' | 'court-spring' | 'court-vault' | 'court-stele';
/** `model`: its file; `s`: metres per unit of it; `top`: height its name hangs at; `clear`: radius of open ground
 * wanted
 *  for the building and its guards, `back`: how far behind the middle of that it stands; `crew`: who sleeps at its
 *  door,
 *  `out` m from its middle; `hoard`: what a vault pays once its guards are down. */
export interface HallPost {
  name: string;
  model: string;
  s: number;
  top: number;
  clear: number;
  crew: readonly (CourtId | UnitId)[];
  out: number;
  tier: 1 | 2;
  back?: number;
  hoard?: { gold: number; loot: LootSourceKey };
}
export const COURT_POSTS = {
  'court-palace': {
    name: t`沉没王庭`,
    model: 'B1',
    s: 18,
    top: 13.6,
    clear: 17,
    back: 6,
    crew: ['QE'],
    out: 15,
    tier: 2,
  },
  'court-temple': {
    name: t`潮汐神殿`,
    model: 'B2',
    s: 12,
    top: 8.6,
    clear: 10,
    crew: ['PB', 'HB', 'HB'],
    out: 6.5,
    tier: 1,
  },
  'court-spring': { name: t`海神圣泉`, model: 'B3', s: 11, top: 7.8, clear: 10, crew: ['C2'], out: 7.5, tier: 1 },
  'court-vault': {
    name: t`深渊宝库`,
    model: 'B4',
    s: 10,
    top: 8.2,
    clear: 10,
    crew: ['T1'],
    out: 7,
    tier: 1,
    hoard: { gold: 300, loot: 'chief' },
  },
  'court-stele': { name: t`远古海神石碑`, model: 'B5', s: 9, top: 9, clear: 7, crew: ['JA'], out: 4.5, tier: 1 },
} as const satisfies Record<CourtSite, HallPost>;
export const isCourtSite = (key: string | undefined): key is CourtSite => !!key && Object.hasOwn(COURT_POSTS, key);
/** Each stele held takes this share off the hero's cooldowns. */
export const STELE_CUT = 0.1;
