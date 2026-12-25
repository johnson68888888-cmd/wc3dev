// The sky forge on a map: what its ten fighters are called, the ranks its wild guards carry in the horde's table, and
// who keeps which landmark. Their numbers: sky-units.ts. As low in the import graph as court-wild.ts.
import { t } from '../i18n/t.ts';
import type { CourtStats, HallPost } from './court-wild.ts';
import { type Line, roster } from './fighter.ts';
import { FORGE_SIZE, UNIT, type UnitId, unitClip } from './sky-units.ts';

const IDS = Object.keys(UNIT) as UnitId[];
/** Its row as panels, the crowd and the army read it; `range` from middle to hide, `rate` one blow and the rest. */
function statsOfMachine(id: UnitId): CourtStats {
  const { name, hp, dmg, spd, armor, armorType, atkType, tall, body, reach, rest } = UNIT[id];
  const rate = Math.round((unitClip(id, 'Attack').seconds + rest) * 100) / 100;
  const range = Math.round((body + reach) * 100) / 100;
  return { name, hp, dmg, range, rate, spd, armor, armorType, atkType, sc: tall, body };
}
export const SKY_STATS = Object.fromEntries(IDS.map((id) => [id, statsOfMachine(id)])) as Readonly<
  Record<UnitId, CourtStats>
>;
export const {
  rank: SKY_RANK,
  call: SKY_ZRANK,
  key: SKY_KEY,
} = roster({
  U01: [26, 'steelGuard', 'steel-guard'],
  U02: [27, 'skyFalcon', 'sky-falcon'],
  U03: [28, 'stormWolf', 'storm-wolf'],
  U04: [29, 'mender', 'sky-mender'],
  U05: [30, 'riftScorpion', 'rift-scorpion'],
  U06: [31, 'arbiter', 'sky-arbiter'],
  U07: [32, 'titan', 'mountain-titan'],
  U08: [33, 'starDrake', 'star-drake'],
  J2: [34, 'emperor', 'sky-emperor'],
  J3: [35, 'ascended', 'sky-ascended'],
} as const satisfies Record<UnitId, Line>);
export type SkyKey = (typeof SKY_KEY)[UnitId];
/** Camp id, portrait and icon of the emperor. */
export const SKY_EMPEROR = SKY_KEY.J2;
/** Clear ground he needs round him, m. */
export const EMPEROR_ARENA = 12;

export type SkySite = 'sky-palace' | 'sky-hive' | 'sky-shrine' | 'sky-works' | 'sky-vault';
export const SKY_POSTS = {
  'sky-palace': {
    name: t`龙皇神庭`,
    model: 'B03',
    s: FORGE_SIZE,
    top: 16.3,
    crew: ['J2'],
    out: 16,
    tier: 2,
  },
  'sky-hive': {
    name: t`三联机兵巢`,
    model: 'B04C',
    s: FORGE_SIZE,
    top: 8.7,
    crew: ['U01', 'U03', 'U03'],
    out: 8.5,
    tier: 1,
  },
  'sky-shrine': {
    name: t`苍穹能源圣殿`,
    model: 'B02',
    s: FORGE_SIZE,
    top: 12.6,
    crew: ['U06', 'U02', 'U02'],
    out: 8.5,
    tier: 2,
  },
  'sky-works': {
    name: t`龙脊机械工坊`,
    model: 'B01B',
    s: FORGE_SIZE,
    top: 6.9,
    crew: ['U05', 'U04'],
    out: 10,
    tier: 1,
  },
  'sky-vault': {
    name: t`星核宝库`,
    model: 'B05',
    s: FORGE_SIZE,
    top: 8.4,
    crew: ['U07', 'U08'],
    out: 10,
    tier: 2,
    hoard: { gold: 500, loot: 'chief' },
  },
} as const satisfies Record<SkySite, HallPost>;
